## Images and files

`![name](url)` shows as an image, video, audio player or file card, chosen by the
extension of the address or the name. The markdown shows while the caret is on it.

To let people add files, say where they go. The editor stores nothing itself.

```tsx
<InkwellKit
  media={{
    upload: (file, onProgress) =>
      new Promise((resolve, reject) => {
        const body = new FormData()
        body.append('file', file)
        // XMLHttpRequest, because `fetch` does not report upload progress.
        const request = new XMLHttpRequest()
        request.open('POST', '/api/upload')
        request.responseType = 'json'
        request.upload.onprogress = (e) => e.lengthComputable && onProgress(e.loaded / e.total)
        request.onload = () =>
          request.status < 300 ? resolve({ url: request.response.url }) : reject(new Error('Upload failed'))
        request.onerror = () => reject(new Error('Upload failed'))
        request.send(body)
      }),
    onError: (error, file) => alert(`Could not add ${file.name}`),
  }}
/>
```

With `upload` set, files can be added from the toolbar, `/image`, `/file`, paste and drag
and drop. A placeholder shows while they upload and is never written into the markdown.

Call `onProgress` with a number from 0 to 1 to show a progress bar and percentage. Without
it, only a spinner shows. Files added together share one bar, weighted by their size. The
result can include `name`, which defaults to the file's name.

`resolveUrl` turns a stored address into one the browser can load, such as a signed URL.
It may return a promise.

```tsx
media={{ resolveUrl: (url) => (url.startsWith('attachment:') ? signedUrlFor(url) : url) }}
```

Only `http`, `https`, `blob`, `data:image` and relative addresses are loaded; others stay
as text. Addresses returned by `resolveUrl` may use your own scheme, such as `asset:`.
Check file type and size on your server: the editor accepts any file the user picks.

If one editor is reused for several documents, give it a `key` per document, so an upload
that is still running cannot land in the next one.

Files are not standard images in other markdown renderers, which will show a broken image
for `![report.pdf](url)`.
