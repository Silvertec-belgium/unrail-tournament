// UNR[AI]L TOURNAMENT as a program. Double-click it: it opens the game in your browser and looks for matches on your own network, also without internet.
// It is the invite server (server/worker.js) for your network. It stops by itself when the game is closed.
package main

import (
	"encoding/json"
	"flag"
	"fmt"
	"net"
	"net/http"
	"net/http/httputil"
	"net/url"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"strings"
	"sync/atomic"
	"time"
)

const port = 47990 // always the same one: a browser keeps your settings per address

var pages atomic.Int32 // how many pages of this computer are open

type beat struct {
	G string `json:"g"`
	P string `json:"p"`           // who says this
	Q bool   `json:"q,omitempty"` // please answer: I just started
	L []obj  `json:"l"`
}

// nets gives the own addresses on the network, with the address that reaches everybody there
func nets() (own, all []net.IP) {
	I, _ := net.Interfaces()
	for _, i := range I {
		if i.Flags&net.FlagUp == 0 || i.Flags&net.FlagLoopback != 0 || i.Flags&net.FlagBroadcast == 0 {
			continue
		}
		A, _ := i.Addrs()
		for _, a := range A {
			n, ok := a.(*net.IPNet)
			if !ok || n.IP.To4() == nil || !(n.IP.IsPrivate() || n.IP.IsLinkLocalUnicast()) {
				continue
			}
			ip, m, b := n.IP.To4(), net.IP(n.Mask).To4(), make(net.IP, 4)
			for k := range b {
				b[k] = ip[k] | ^m[k]
			}
			own, all = append(own, ip), append(all, b)
		}
	}
	return
}

func local(q *http.Request) bool {
	h, _, _ := net.SplitHostPort(q.RemoteAddr)
	ip := net.ParseIP(h)
	return ip != nil && ip.IsLoopback()
}

// ours: a page of the game itself, not some website that tries addresses on this computer
func ours(q *http.Request) bool {
	h, _, err := net.SplitHostPort(q.Host)
	if err != nil {
		h = q.Host
	}
	if ip := net.ParseIP(h); h != "localhost" && (ip == nil || !(ip.IsLoopback() || ip.IsPrivate() || ip.IsLinkLocalUnicast())) {
		return false
	}
	o := q.Header.Get("Origin")
	return o == "" || o == "http://"+q.Host
}

func main() {
	quiet := flag.Bool("quiet", false, "do not open the browser, and keep running")
	dir := flag.String("game", "", "the folder of the game")
	flag.Parse()
	if *dir == "" {
		x, _ := os.Executable()
		*dir = filepath.Dir(x)
	}
	home := fmt.Sprintf("http://localhost:%d/", port)
	l, err := net.Listen("tcp4", fmt.Sprintf(":%d", port))
	if err != nil { // it is running already
		if !*quiet {
			open(home)
		}
		return
	}
	S, me := newServer(), word(12)
	u, err := net.ListenPacket("udp4", fmt.Sprintf(":%d", port))
	if err == nil {
		say := func(q bool) {
			S.mu.Lock()
			b, _ := json.Marshal(beat{"unrail", me, q, S.mine()})
			S.mu.Unlock()
			_, A := nets()
			for _, a := range A {
				u.WriteTo(b, &net.UDPAddr{IP: a, Port: port})
			}
		}
		S.told = func() { say(false) }
		go func() {
			b := make([]byte, 65536)
			for {
				n, from, err := u.ReadFrom(b)
				if err != nil {
					return
				}
				var m beat
				if json.Unmarshal(b[:n], &m) != nil || m.G != "unrail" || m.P == me {
					continue
				}
				S.heard(from.(*net.UDPAddr).IP.String(), m.L)
				if m.Q {
					say(false)
				}
			}
		}()
		go func() {
			say(true)
			for range time.Tick(2 * time.Second) {
				S.mu.Lock()
				n := len(S.mine())
				S.mu.Unlock()
				if n > 0 {
					say(false)
				}
				S.tidy()
			}
		}()
	}
	files := http.FileServer(http.Dir(*dir))
	h := http.HandlerFunc(func(w http.ResponseWriter, q *http.Request) {
		if q.Method != "GET" && q.Method != "HEAD" || !ours(q) {
			http.Error(w, "Not found", 404)
			return
		}
		p := strings.Split(strings.Trim(q.URL.Path, "/"), "/")
		if p[0] != "v1" { // only the game, nothing else that lies in the folder
			if q.URL.Path == "/" || q.URL.Path == "/index.html" || q.URL.Path == "/CREDITS.txt" || ((p[0] == "js" || p[0] == "data" || p[0] == "licences") && len(p) > 1 && !strings.HasSuffix(q.URL.Path, "/")) {
				w.Header().Set("Cache-Control", "no-cache")
				files.ServeHTTP(w, q)
				return
			}
			http.Error(w, "Not found", 404)
			return
		}
		what, id := "", ""
		if len(p) > 1 {
			what = p[1]
		}
		if len(p) > 2 {
			id = p[2]
		}
		if what == "hello" {
			w.Header().Set("Content-Type", "application/json")
			w.Header().Set("Cache-Control", "no-store")
			a := []string{}
			if local(q) {
				own, _ := nets()
				for _, i := range own {
					a = append(a, i.String())
				}
			} else if x, _, e := net.SplitHostPort(q.RemoteAddr); e == nil {
				a = append(a, x)
			}
			json.NewEncoder(w).Encode(obj{"game": "unrail", "v": 1, "lan": 1, "home": a})
			return
		}
		if id != "" && !isID.MatchString(id) {
			http.Error(w, "Not found", 404)
			return
		}
		if what == "join" { // on another computer: pass it on
			S.mu.Lock()
			e, far := S.far[id]
			S.mu.Unlock()
			if far {
				t := &url.URL{Scheme: "http", Host: fmt.Sprintf("%s:%d", e.at, port)}
				(&httputil.ReverseProxy{Rewrite: func(r *httputil.ProxyRequest) { r.SetURL(t); r.Out.Host = t.Host; r.Out.Header.Del("Origin") }}).ServeHTTP(w, q)
				return
			}
		}
		if what != "list" && what != "host" && what != "join" && what != "app" {
			http.Error(w, "Not found", 404)
			return
		}
		s, err := upgrade(w, q)
		if err != nil {
			return
		}
		who, _, _ := net.SplitHostPort(q.RemoteAddr)
		switch what {
		case "list":
			S.list(s)
		case "host":
			S.hostLine(s, id)
		case "join":
			S.guestLine(s, id, who)
		case "app": // a page is open
			pages.Add(1)
			loop(s, func(obj) {})
			pages.Add(-1)
			s.close()
		}
	})
	go (&http.Server{Handler: h, ReadHeaderTimeout: 10 * time.Second}).Serve(l)
	if *quiet {
		select {}
	}
	open(home)
	for none, up := 0, time.Now(); none < 30; time.Sleep(time.Second) { // half a minute after the last page is closed
		if pages.Load() > 0 || time.Since(up) < 2*time.Minute {
			none = 0
		} else {
			none++
		}
	}
}

func open(u string) {
	c := map[string][]string{"windows": {"rundll32", "url.dll,FileProtocolHandler"}, "darwin": {"open"}}[runtime.GOOS]
	if c == nil {
		c = []string{"xdg-open"}
	}
	exec.Command(c[0], append(c[1:], u)...).Start()
}
