// Package upload menyimpan gambar di disk.
package upload

import (
	"crypto/rand"
	"encoding/hex"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"regexp"

	"master-prompt/backend/internal/httpx"
)

const Prefix = "/api/uploads/"

var nameRe = regexp.MustCompile(`^[0-9a-f]{32}\.(jpg|png|webp|gif)$`)

var types = map[string]string{"image/jpeg": ".jpg", "image/png": ".png", "image/webp": ".webp", "image/gif": ".gif"}

// Valid memastikan URL gambar berasal dari server ini.
func Valid(url string) bool {
	return len(url) > len(Prefix) && url[:len(Prefix)] == Prefix && nameRe.MatchString(url[len(Prefix):])
}

type Handler struct{ Dir string }

// Save menerima form multipart dengan field "file".
func (h Handler) Save(w http.ResponseWriter, r *http.Request) {
	r.Body = http.MaxBytesReader(w, r.Body, 10<<20)
	f, _, err := r.FormFile("file")
	if err != nil {
		httpx.Error(w, 400, "Choose an image under 10 MB.")
		return
	}
	defer f.Close()
	data, err := io.ReadAll(f)
	if err != nil {
		httpx.Fail(w, err)
		return
	}
	ext, ok := types[http.DetectContentType(data)]
	if !ok {
		httpx.Error(w, 400, "Use a JPG, PNG, WebP or GIF image.")
		return
	}
	b := make([]byte, 16)
	if _, err := rand.Read(b); err != nil {
		httpx.Fail(w, err)
		return
	}
	name := hex.EncodeToString(b) + ext
	if err := os.WriteFile(filepath.Join(h.Dir, name), data, 0o644); err != nil {
		httpx.Fail(w, err)
		return
	}
	httpx.JSON(w, 201, map[string]string{"url": Prefix + name})
}

func (h Handler) Serve(w http.ResponseWriter, r *http.Request) {
	name := r.PathValue("name")
	if !nameRe.MatchString(name) {
		http.NotFound(w, r)
		return
	}
	w.Header().Set("X-Content-Type-Options", "nosniff")
	http.ServeFile(w, r, filepath.Join(h.Dir, name))
}
