// Package httpx berisi bantuan kecil untuk request dan response JSON.
package httpx

import (
	"encoding/json"
	"errors"
	"log"
	"net"
	"net/http"
	"os"
	"strings"

	"github.com/jackc/pgx/v5/pgconn"
)

func JSON(w http.ResponseWriter, status int, v any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(v)
}

func Error(w http.ResponseWriter, status int, message string) {
	JSON(w, status, map[string]string{"error": message})
}

// Fail mencatat error asli di server tanpa membocorkannya ke pengguna.
func Fail(w http.ResponseWriter, err error) {
	log.Println("error:", err)
	Error(w, http.StatusInternalServerError, "Something went wrong. Try again.")
}

func Decode(w http.ResponseWriter, r *http.Request, v any) bool {
	if !strings.HasPrefix(r.Header.Get("Content-Type"), "application/json") {
		Error(w, http.StatusUnsupportedMediaType, "Send JSON.")
		return false
	}
	if err := json.NewDecoder(http.MaxBytesReader(w, r.Body, 64<<10)).Decode(v); err != nil {
		Error(w, http.StatusBadRequest, "Invalid request.")
		return false
	}
	return true
}

// Unique bernilai true kalau data melanggar UNIQUE di database.
func Unique(err error) bool {
	var pg *pgconn.PgError
	return errors.As(err, &pg) && pg.Code == "23505"
}

func IP(r *http.Request) string {
	// di Vercel, RemoteAddr adalah proxy; IP pengunjung ada di x-real-ip
	if ip := r.Header.Get("X-Real-IP"); ip != "" && os.Getenv("VERCEL") != "" {
		return ip
	}
	host, _, err := net.SplitHostPort(r.RemoteAddr)
	if err != nil {
		return r.RemoteAddr
	}
	return host
}

// Title membuat huruf awal besar, sama seperti nama penulis di frontend.
func Title(s string) string {
	if s == "" {
		return s
	}
	return strings.ToUpper(s[:1]) + s[1:]
}
