package main

import (
	"net/http"
	"slices"
	"sync"
	"time"

	"master-prompt/backend/internal/httpx"
)

// protect menolak request pengubah data dari situs lain (CSRF).
func protect(origins []string, next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		origin := r.Header.Get("Origin")
		if r.Method != http.MethodGet && r.Method != http.MethodHead && origin != "" && !slices.Contains(origins, origin) {
			httpx.Error(w, http.StatusForbidden, "Origin not allowed.")
			return
		}
		next.ServeHTTP(w, r)
	})
}

// limiter: maksimal 20 request auth per menit untuk tiap IP.
func limiter() func(http.HandlerFunc) http.HandlerFunc {
	var mu sync.Mutex
	hits := map[string]int{}
	reset := time.Now()
	return func(next http.HandlerFunc) http.HandlerFunc {
		return func(w http.ResponseWriter, r *http.Request) {
			mu.Lock()
			if time.Since(reset) > time.Minute {
				clear(hits)
				reset = time.Now()
			}
			hits[httpx.IP(r)]++
			n := hits[httpx.IP(r)]
			mu.Unlock()
			if n > 20 {
				httpx.Error(w, http.StatusTooManyRequests, "Too many attempts. Wait a minute.")
				return
			}
			next(w, r)
		}
	}
}
