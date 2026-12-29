package main

// The same as server/worker.js, but for the own network: a lobby per match, and the list. Everything is in memory.

import (
	"crypto/rand"
	"crypto/subtle"
	"encoding/json"
	"regexp"
	"strings"
	"sync"
	"time"
	"unicode"
)

type obj = map[string]any

const abc = "abcdefghijkmnpqrstuvwxyz23456789"

func word(n int) string {
	b := make([]byte, n)
	rand.Read(b)
	for i := range b {
		b[i] = abc[b[i]&31]
	}
	return string(b)
}

func text(v any, n int) string {
	s, _ := v.(string)
	s = strings.Map(func(r rune) rune {
		if unicode.IsControl(r) || unicode.Is(unicode.Cf, r) || r == '<' || r == '>' {
			return -1
		}
		return r
	}, s)
	if r := []rune(strings.TrimSpace(s)); len(r) > n {
		return strings.TrimSpace(string(r[:n]))
	}
	return strings.TrimSpace(s)
}
func num(v any, a, b int) int {
	f, ok := v.(float64)
	if !ok || !(f > float64(a)) {
		return a
	}
	return int(min(f, float64(b)))
}
func yes(v any) int {
	switch x := v.(type) {
	case bool:
		if x {
			return 1
		}
	case float64:
		if x != 0 {
			return 1
		}
	}
	return 0
}
func or(s, d string) string {
	if s == "" {
		return d
	}
	return s
}
func same(a, b string) bool { return a != "" && subtle.ConstantTimeCompare([]byte(a), []byte(b)) == 1 }
func plain(v any) string    { return strings.ToLower(strings.Join(strings.Fields(text(v, 24)), " ")) }
func facts(v any) obj {
	o, _ := v.(obj)
	return obj{"name": or(text(o["name"], 40), "Match"), "nick": or(text(o["nick"], 16), "Player"), "m": num(o["m"], 0, 9), "map": num(o["map"], 0, 999), "ig": yes(o["ig"]), "vs": yes(o["vs"]), "lim": num(o["lim"], 0, 100), "min": num(o["min"], 0, 60), "n": num(o["n"], 0, 64), "max": num(o["max"], 0, 64), "w": num(o["w"], 0, 64), "on": yes(o["on"])}
}

var cards = regexp.MustCompile(`^KT\d{1,4}-[A-Za-z0-9+/]{60,}$`)

func isCard(s string) bool { return len(s) < 4010 && cards.MatchString(s) }

var isTok = regexp.MustCompile(`^[a-z0-9]{16}$`)
var isID = regexp.MustCompile(`^[a-z2-9]{5}$`)

type guest struct {
	s              *sock
	g, w           int
	nm, tok        string
	ok, okay, done bool
}
type wrong struct {
	n    int
	till time.Time
}
type lobby struct {
	id, key, heir, code, kind, pw, v string
	ask                              int
	f                                obj
	host                             *sock
	seen                             time.Time
	guests                           map[*guest]bool
	next                             int
	out                              map[string]bool
	bad                              map[string]wrong
}
type server struct {
	mu   sync.Mutex
	L    map[string]*lobby
	eyes map[*sock]bool
	far  map[string]entry // matches on other computers
	told func()           // tell the network about a change
}
type entry struct {
	at   string // address of that computer
	o    obj
	seen time.Time
}

func newServer() *server {
	return &server{L: map[string]*lobby{}, eyes: map[*sock]bool{}, far: map[string]entry{}, told: func() {}}
}
func bye(s *sock, why string) { s.say(obj{"t": "no", "why": why}); s.close() }

func (l *lobby) row() obj {
	o := obj{"id": l.id, "v": l.v, "lock": 0}
	if l.kind == "code" {
		o["lock"] = 1
	}
	for k, v := range l.f {
		o[k] = v
	}
	return o
}

// mine: the open matches of this computer
func (S *server) mine() []obj {
	r := []obj{}
	for _, l := range S.L {
		if l.kind != "priv" && l.host != nil {
			r = append(r, l.row())
		}
	}
	return r
}
func (S *server) all(o obj) {
	for s := range S.eyes {
		go s.say(o)
	}
}
func (S *server) show(l *lobby) {
	if l.kind == "priv" {
		S.all(obj{"t": "del", "id": l.id})
	} else {
		S.all(obj{"t": "set", "o": l.row()})
	}
	go S.told()
}

func (S *server) list(s *sock) {
	S.mu.Lock()
	r := S.mine()
	for _, e := range S.far {
		r = append(r, e.o)
	}
	S.eyes[s] = true
	s.say(obj{"t": "all", "l": r})
	S.mu.Unlock()
	for {
		m, err := s.read()
		if err != nil {
			break
		}
		if m == "p" {
			s.frame(1, []byte("q"))
		}
	}
	S.mu.Lock()
	delete(S.eyes, s)
	S.mu.Unlock()
	s.close()
}

// loop reads messages until the line ends
func loop(s *sock, f func(o obj)) {
	n, at := 0, time.Now()
	for {
		m, err := s.read()
		if err != nil {
			return
		}
		if m == "p" {
			s.frame(1, []byte("q"))
			continue
		}
		if time.Since(at) > 10*time.Second {
			n, at = 0, time.Now()
		}
		if n++; n > 40 {
			bye(s, "busy")
			return
		}
		var o obj
		if json.Unmarshal([]byte(m), &o) != nil || o == nil {
			bye(s, "bad")
			return
		}
		f(o)
	}
}

func (S *server) hostLine(s *sock, id string) {
	var l *lobby
	loop(s, func(o obj) {
		S.mu.Lock()
		defer S.mu.Unlock()
		if l == nil {
			switch o["t"] {
			case "open":
				if id != "" || len(S.L) >= 20 {
					bye(s, "again")
					return
				}
				l = &lobby{id: word(5), key: word(24), heir: word(24), code: word(6), kind: "priv", v: text(o["v"], 12), f: facts(o["f"]), guests: map[*guest]bool{}, out: map[string]bool{}, bad: map[string]wrong{}}
				S.L[l.id] = l
				l.set(o)
			case "back":
				k, _ := o["key"].(string)
				q := S.L[id]
				if q == nil || !(same(k, q.key) || same(k, q.heir)) {
					bye(s, "gone")
					return
				}
				if !same(k, q.key) {
					if q.host != nil {
						bye(s, "wait")
						return
					}
					q.key, q.heir = word(24), word(24)
				} else if q.host != nil {
					go bye(q.host, "other")
				}
				l = q
			default:
				bye(s, "bad")
				return
			}
			l.host = s
			s.say(obj{"t": "open", "id": l.id, "code": l.code, "key": l.key, "heir": l.heir, "kind": l.kind})
			for g := range l.guests {
				if g.g > 0 && !g.done {
					g.ok = l.ask == 0 || g.okay
					s.say(g.news())
				}
			}
			s.say(obj{"t": "listed", "ok": 1})
			S.show(l)
			return
		}
		if l.host != s {
			return
		}
		to := func() *guest {
			for g := range l.guests {
				if g.g > 0 && g.g == num(o["g"], 0, 1e9) {
					return g
				}
			}
			return nil
		}
		switch o["t"] {
		case "set":
			l.set(o)
			s.say(obj{"t": "set"})
			S.show(l)
		case "code":
			l.code = word(6)
			s.say(obj{"t": "code", "code": l.code})
		case "card":
			if c, _ := o["s"].(string); isCard(c) {
				if g := to(); g != nil && g.ok {
					go g.s.say(obj{"t": "card", "s": c})
				}
			}
		case "yes":
			if g := to(); g != nil && !g.ok {
				g.ok, g.okay = true, true
				go g.s.say(obj{"t": "soon", "f": l.f})
				s.say(g.news())
			}
		case "no":
			if g := to(); g != nil {
				why, _ := o["why"].(string)
				if why != "size" && why != "seats" {
					why = "no"
				}
				go bye(g.s, why)
			}
		case "out":
			if t, _ := o["tok"].(string); isTok.MatchString(t) {
				l.out[t] = true
			}
			if g := to(); g != nil {
				go bye(g.s, "out")
			}
		case "end":
			S.end(l, "end")
		}
	})
	s.close()
	S.mu.Lock()
	if l != nil && l.host == s { // half a minute to come back
		l.host, l.seen = nil, time.Now()
		S.all(obj{"t": "del", "id": l.id})
		go S.told()
	}
	S.mu.Unlock()
}
func (g *guest) news() obj {
	t := "ask"
	if g.ok {
		t = "new"
	}
	return obj{"t": t, "g": g.g, "nm": g.nm, "w": g.w, "tok": g.tok}
}
func (l *lobby) set(o obj) {
	if f, ok := o["f"].(obj); ok {
		l.f = facts(f)
	}
	if a, ok := o["ask"]; ok {
		l.ask = yes(a)
	}
	switch k, _ := o["kind"].(string); k {
	case "pub", "priv":
		l.kind, l.pw = k, ""
	case "code":
		l.kind = k
		if p := plain(o["pw"]); len([]rune(p)) > 2 {
			l.pw = p
		} else if l.pw == "" {
			l.kind = "priv"
		}
	}
}
func (S *server) end(l *lobby, why string) {
	if S.L[l.id] != l {
		return
	}
	delete(S.L, l.id)
	for g := range l.guests {
		go bye(g.s, why)
	}
	if l.host != nil {
		go bye(l.host, why)
	}
	S.all(obj{"t": "del", "id": l.id})
	go S.told()
}

func (S *server) guestLine(s *sock, id, who string) {
	S.mu.Lock()
	l := S.L[id]
	if l == nil || len(l.guests) >= 60 {
		S.mu.Unlock()
		if l == nil {
			bye(s, "gone")
		} else {
			bye(s, "busy")
		}
		return
	}
	g := &guest{s: s}
	l.guests[g] = true
	hi := obj{"t": "lobby", "v": l.v, "lock": l.row()["lock"], "ask": l.ask, "away": 0}
	if l.host == nil {
		hi["away"] = 1
	}
	if l.kind == "priv" {
		hi["priv"] = 1
	} else {
		hi["f"] = l.f
	}
	s.say(hi)
	S.mu.Unlock()
	loop(s, func(o obj) {
		S.mu.Lock()
		defer S.mu.Unlock()
		if S.L[id] != l {
			bye(s, "gone")
			return
		}
		l.knock(g, o, who)
	})
	s.close()
	S.mu.Lock()
	delete(l.guests, g)
	if g.g > 0 && !g.done && l.host != nil {
		go l.host.say(obj{"t": "left", "g": g.g})
	}
	S.mu.Unlock()
}
func (l *lobby) knock(g *guest, o obj, who string) {
	s, t := g.s, o["t"]
	if t == "card" {
		if c, _ := o["s"].(string); g.ok && !g.done && l.host != nil && isCard(c) {
			g.done = true
			go l.host.say(obj{"t": "card", "g": g.g, "s": c})
		}
		return
	}
	if (t != "look" && t != "in") || g.g > 0 {
		return
	}
	if text(o["v"], 12) != l.v {
		s.say(obj{"t": "no", "why": "old", "v": l.v})
		s.close()
		return
	}
	tok, _ := o["tok"].(string)
	if !isTok.MatchString(tok) {
		tok = ""
	}
	if l.out[tok] {
		bye(s, "out")
		return
	}
	code, _ := o["code"].(string)
	if code != "" || l.kind == "code" {
		b := l.bad[who]
		if left := time.Until(b.till); b.n >= 5 && left > 0 {
			s.say(obj{"t": "no", "why": "slow", "s": int(left.Seconds()) + 1})
			s.close()
			return
		}
		pw := plain(o["pw"])
		if !(code != "" && same(strings.ToLower(code), l.code)) && !(code == "" && same(pw, l.pw)) {
			if code != "" || pw != "" {
				b.n++
				if b.n >= 5 {
					b.till = time.Now().Add(time.Minute * time.Duration(min(30, 1<<min(b.n-5, 5))))
				}
				l.bad[who] = b
			}
			if code != "" {
				bye(s, "link")
			} else {
				s.say(obj{"t": "pw", "bad": yes(pw != "")})
			}
			return
		}
	} else if l.kind != "pub" {
		bye(s, "gone")
		return
	}
	away := yes(l.host == nil)
	if t == "look" {
		s.say(obj{"t": "look", "f": l.f, "ask": l.ask, "away": away})
		return
	}
	if away == 1 {
		bye(s, "away")
		return
	}
	g.w = yes(o["w"])
	if g.w == 1 && l.f["w"].(int) >= 8 {
		bye(s, "seats")
		return
	}
	if g.w == 0 && l.f["n"].(int) >= l.f["max"].(int) {
		bye(s, "size")
		return
	}
	l.next++
	g.g, g.nm, g.tok, g.ok = l.next, or(text(o["nm"], 16), "Player"), tok, l.ask == 0
	go l.host.say(g.news())
	if g.ok {
		s.say(obj{"t": "soon", "f": l.f})
	} else {
		s.say(obj{"t": "wait", "f": l.f})
	}
}

// tidy forgets lobbies without a host, and computers that went silent
func (S *server) tidy() {
	S.mu.Lock()
	defer S.mu.Unlock()
	for _, l := range S.L {
		if l.host == nil && time.Since(l.seen) > 30*time.Second {
			S.end(l, "gone")
		}
	}
	for id, e := range S.far {
		if time.Since(e.seen) > 8*time.Second {
			delete(S.far, id)
			S.all(obj{"t": "del", "id": id})
		}
	}
}

// heard takes in what another computer says it has open
func (S *server) heard(at string, rows []obj) {
	S.mu.Lock()
	defer S.mu.Unlock()
	have := map[string]bool{}
	for i, r := range rows {
		id, _ := r["id"].(string)
		if i > 9 || !isID.MatchString(id) || S.L[id] != nil {
			continue
		}
		old, known := S.far[id]
		if (!known && len(S.far) >= 100) || (known && old.at != at) {
			continue
		}
		o := facts(r)
		o["id"], o["v"], o["lock"] = id, text(r["v"], 12), yes(r["lock"])
		have[id] = true
		S.far[id] = entry{at, o, time.Now()}
		a, _ := json.Marshal(old.o)
		b, _ := json.Marshal(o)
		if string(a) != string(b) {
			S.all(obj{"t": "set", "o": o})
		}
	}
	for id, e := range S.far {
		if e.at == at && !have[id] {
			delete(S.far, id)
			S.all(obj{"t": "del", "id": id})
		}
	}
}
