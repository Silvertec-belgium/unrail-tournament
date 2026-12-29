package main

// A small WebSocket server: only text messages, which is all the game sends.

import (
	"bufio"
	"crypto/sha1"
	"encoding/base64"
	"encoding/binary"
	"encoding/json"
	"errors"
	"io"
	"net"
	"net/http"
	"strings"
	"sync"
	"time"
)

const biggest = 16 << 10 // the invite server takes at most 9000 signs as well

type sock struct {
	c    net.Conn
	r    *bufio.Reader
	mu   sync.Mutex
	once sync.Once
}

func upgrade(w http.ResponseWriter, q *http.Request) (*sock, error) {
	key := q.Header.Get("Sec-WebSocket-Key")
	if !strings.EqualFold(q.Header.Get("Upgrade"), "websocket") || key == "" {
		http.Error(w, "This address is for the game", 426)
		return nil, errors.New("no websocket")
	}
	h, ok := w.(http.Hijacker)
	if !ok {
		return nil, errors.New("no hijack")
	}
	c, rw, err := h.Hijack()
	if err != nil {
		return nil, err
	}
	sum := sha1.Sum([]byte(key + "258EAFA5-E914-47DA-95CA-C5AB0DC85B11"))
	c.SetDeadline(time.Now().Add(10 * time.Second))
	if _, err = io.WriteString(c, "HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: "+base64.StdEncoding.EncodeToString(sum[:])+"\r\n\r\n"); err != nil {
		c.Close()
		return nil, err
	}
	return &sock{c: c, r: rw.Reader}, nil
}

func (s *sock) frame(op byte, b []byte) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	h := []byte{0x80 | op}
	switch n := len(b); {
	case n < 126:
		h = append(h, byte(n))
	case n < 65536:
		h = append(h, 126, byte(n>>8), byte(n))
	default:
		h = binary.BigEndian.AppendUint64(append(h, 127), uint64(n))
	}
	s.c.SetWriteDeadline(time.Now().Add(5 * time.Second))
	_, err := s.c.Write(append(h, b...))
	return err
}

func (s *sock) say(o any) {
	if b, err := json.Marshal(o); err == nil {
		if s.frame(1, b) != nil {
			s.close()
		}
	}
}

func (s *sock) close() {
	s.once.Do(func() { s.frame(8, []byte{0x0f, 0xa0}); s.c.Close() })
}

// read gives the next message. The game sends "p" every 45 seconds, so a line that is silent for 2 minutes is dead.
func (s *sock) read() (string, error) {
	var msg []byte
	for {
		s.c.SetReadDeadline(time.Now().Add(2 * time.Minute))
		var h [2]byte
		if _, err := io.ReadFull(s.r, h[:]); err != nil {
			return "", err
		}
		n := uint64(h[1] & 127)
		if n == 126 {
			var b [2]byte
			if _, err := io.ReadFull(s.r, b[:]); err != nil {
				return "", err
			}
			n = uint64(binary.BigEndian.Uint16(b[:]))
		} else if n == 127 {
			return "", errors.New("too big")
		}
		if h[1]&128 == 0 || uint64(len(msg))+n > biggest {
			return "", errors.New("bad frame")
		}
		var k [4]byte
		if _, err := io.ReadFull(s.r, k[:]); err != nil {
			return "", err
		}
		b := make([]byte, n)
		if _, err := io.ReadFull(s.r, b); err != nil {
			return "", err
		}
		for i := range b {
			b[i] ^= k[i&3]
		}
		switch h[0] & 15 {
		case 8:
			return "", io.EOF
		case 9:
			if err := s.frame(10, b); err != nil {
				return "", err
			}
			continue
		case 10:
			continue
		case 0, 1:
			msg = append(msg, b...)
		default:
			return "", errors.New("only text")
		}
		if h[0]&128 != 0 {
			return string(msg), nil
		}
	}
}
