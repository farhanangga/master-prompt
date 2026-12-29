package upload

// Penyimpanan Supabase Storage. Aktif kalau SUPABASE_URL dan
// SUPABASE_SECRET_KEY diisi. File sementara (tmp-*.jpg) juga disimpan di sana
// (postPrompt/tmp/) karena di serverless disk tidak dibagi antar instance.

import (
	"bytes"
	"fmt"
	"io"
	"io/fs"
	"net/http"
	"os"
	"strings"
	"time"
)

var buckets = map[string]string{"posts": "postPrompt", "profiles": "profilePicture"}

var client = &http.Client{Timeout: 20 * time.Second}

// remote mengembalikan path objek di Storage; ok=false kalau file disimpan di disk.
func remote(name string) (string, bool) {
	if os.Getenv("SUPABASE_URL") == "" || os.Getenv("SUPABASE_SECRET_KEY") == "" {
		return "", false
	}
	if tmpRe.MatchString(name) {
		return "postPrompt/tmp/" + name, true
	}
	kind, base, found := strings.Cut(name, "/")
	if !found || buckets[kind] == "" {
		return "", false
	}
	return buckets[kind] + "/" + base, true
}

func call(method, object string, body []byte) ([]byte, error) {
	url := strings.TrimRight(os.Getenv("SUPABASE_URL"), "/") + "/storage/v1/object/" + object
	req, err := http.NewRequest(method, url, bytes.NewReader(body))
	if err != nil {
		return nil, err
	}
	key := os.Getenv("SUPABASE_SECRET_KEY")
	req.Header.Set("apikey", key)
	if strings.HasPrefix(key, "eyJ") { // key lama (service_role) berbentuk JWT
		req.Header.Set("Authorization", "Bearer "+key)
	}
	if method == http.MethodPost {
		req.Header.Set("Content-Type", "image/jpeg")
		req.Header.Set("x-upsert", "true")
	}
	res, err := client.Do(req)
	if err != nil {
		return nil, err
	}
	defer res.Body.Close()
	data, err := io.ReadAll(res.Body)
	if err != nil {
		return nil, err
	}
	// Storage kadang membalas 400 dengan statusCode 404 untuk objek yang tidak ada
	if res.StatusCode == http.StatusNotFound ||
		res.StatusCode == http.StatusBadRequest && bytes.Contains(data, []byte(`"statusCode":"404"`)) {
		return nil, fs.ErrNotExist
	}
	if res.StatusCode >= 300 {
		return nil, fmt.Errorf("supabase storage %s %s: %s %s", method, object, res.Status, data)
	}
	return data, nil
}
