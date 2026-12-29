// Package upload menyimpan gambar di disk.
//
// Semua gambar berformat JPG:
//   posts/{idPost}-{judul}.jpg
//   profiles/{idUser}-{username}.jpg
// File yang baru diunggah disimpan sementara sebagai tmp-{acak}.jpg, lalu diberi
// nama tetap setelah post atau profil tersimpan (ID baru ada saat itu).
package upload

import (
	"bytes"
	"crypto/rand"
	"encoding/hex"
	"errors"
	"io"
	"io/fs"
	"log"
	"net/http"
	"os"
	"path/filepath"
	"regexp"
	"strconv"
	"strings"
	"time"

	"master-prompt/backend/internal/httpx"
)

const Prefix = "/api/uploads/"

var (
	tmpRe   = regexp.MustCompile(`^tmp-[0-9a-f]{32}\.jpg$`)
	namedRe = regexp.MustCompile(`^(posts|profiles)/[0-9]+-[a-z0-9_-]+\.jpg$`)
	// nama acak versi lama, tetap bisa dibuka
	oldRe  = regexp.MustCompile(`^[0-9a-f]{32}\.(jpg|png|webp|gif)$`)
	slugRe = regexp.MustCompile(`[^a-z0-9_]+`)
)

// rel mengambil nama file dari URL (tanpa ?v=...); kosong kalau bukan milik server ini.
func rel(url string) string {
	url, _, _ = strings.Cut(url, "?")
	name, ok := strings.CutPrefix(url, Prefix)
	if !ok || !(tmpRe.MatchString(name) || namedRe.MatchString(name) || oldRe.MatchString(name)) {
		return ""
	}
	return name
}

func file(dir, name string) string { return filepath.Join(dir, filepath.FromSlash(name)) }

// NewUpload bernilai true kalau url adalah unggahan baru yang benar-benar ada.
func NewUpload(dir, url string) bool {
	name := rel(url)
	if !tmpRe.MatchString(name) || url != Prefix+name {
		return false
	}
	_, err := read(dir, name)
	return err == nil
}

// Name menghasilkan "{id}-{label}" yang aman untuk nama file.
func Name(id int64, label string) string {
	s := strings.Trim(slugRe.ReplaceAllString(strings.ToLower(label), "-"), "-")
	if len(s) > 60 {
		s = strings.TrimRight(s[:60], "-")
	}
	if s == "" {
		s = "image"
	}
	return strconv.FormatInt(id, 10) + "-" + s
}

// Remove menghapus file sementara atau file bernama tetap. File versi lama dibiarkan.
func Remove(dir, url string) {
	if name := rel(url); tmpRe.MatchString(name) || namedRe.MatchString(name) {
		if object, ok := remote(name); ok {
			if _, err := call(http.MethodDelete, object, nil); err != nil {
				log.Println("hapus gambar:", err)
			}
			return
		}
		_ = os.Remove(file(dir, name))
	}
}

// Place menyalin gambar di url ke {kind}/{base}.jpg dan mengembalikan URL barunya.
// old adalah URL yang tersimpan sebelumnya. Panggil cleanup setelah database diperbarui.
func Place(dir, url, old, kind, base string) (string, func(), error) {
	dest := kind + "/" + base + ".jpg"
	src := rel(url)
	drop := func(u string) {
		if rel(u) != dest {
			Remove(dir, u)
		}
	}
	// sudah sesuai, atau file lama non-JPG (ubah dengan cmd/rename-images)
	if src == dest || !strings.HasSuffix(src, ".jpg") {
		return url, func() {
			if old != url {
				drop(old)
			}
		}, nil
	}
	data, err := read(dir, src)
	if err != nil {
		return "", nil, err
	}
	if err := Write(dir, dest, data); err != nil {
		return "", nil, err
	}
	// ?v= supaya browser tidak memakai gambar lama dari cache
	next := Prefix + dest + "?v=" + strconv.FormatInt(time.Now().UnixMilli(), 10)
	return next, func() { drop(url); drop(old) }, nil
}

func read(dir, name string) ([]byte, error) {
	if object, ok := remote(name); ok {
		return call(http.MethodGet, object, nil)
	}
	return os.ReadFile(file(dir, name))
}

// Write menyimpan data ke Supabase Storage, atau ke dir/name di disk.
func Write(dir, name string, data []byte) error {
	if object, ok := remote(name); ok {
		_, err := call(http.MethodPost, object, data)
		return err
	}
	path := file(dir, name)
	if err := os.MkdirAll(filepath.Dir(path), 0o755); err != nil {
		return err
	}
	return os.WriteFile(path, data, 0o644)
}

// Path mengembalikan lokasi file di disk untuk sebuah URL; kosong kalau tidak dikenal.
func Path(dir, url string) string {
	if name := rel(url); name != "" {
		return file(dir, name)
	}
	return ""
}

type Handler struct{ Dir string }

// Save menerima form multipart dengan field "file" berisi JPG.
// Frontend sudah mengubah PNG, WebP, dan GIF menjadi JPG sebelum mengunggah.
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
	if http.DetectContentType(data) != "image/jpeg" {
		httpx.Error(w, 400, "Use a JPG image.")
		return
	}
	b := make([]byte, 16)
	if _, err := rand.Read(b); err != nil {
		httpx.Fail(w, err)
		return
	}
	name := "tmp-" + hex.EncodeToString(b) + ".jpg"
	if err := Write(h.Dir, name, data); err != nil {
		httpx.Fail(w, err)
		return
	}
	httpx.JSON(w, 201, map[string]string{"url": Prefix + name})
}

func (h Handler) Serve(w http.ResponseWriter, r *http.Request) {
	name := r.PathValue("name")
	if kind := r.PathValue("kind"); kind != "" {
		name = kind + "/" + name
	}
	path := Path(h.Dir, Prefix+name)
	if path == "" {
		http.NotFound(w, r)
		return
	}
	w.Header().Set("X-Content-Type-Options", "nosniff")
	if object, ok := remote(rel(Prefix + name)); ok {
		data, err := call(http.MethodGet, object, nil)
		if errors.Is(err, fs.ErrNotExist) {
			http.NotFound(w, r)
			return
		}
		if err != nil {
			httpx.Fail(w, err)
			return
		}
		w.Header().Set("Content-Type", "image/jpeg")
		http.ServeContent(w, r, "", time.Time{}, bytes.NewReader(data))
		return
	}
	http.ServeFile(w, r, path)
}
