// R2 storage adapter. Supabase remains responsible for authentication.
const API = "https://mmifazek-storage.mrobika84.workers.dev";
const MEDIA = "https://images.mmifazek.hu";
const encodePath = path => path.split('/').map(encodeURIComponent).join('/');
const endpoint = (route, params = {}) => API + route + '?' + new URLSearchParams(params);
export function createR2Storage(client) {
  async function call(route, params, options = {}, admin = false, blob = false) {
    try {
      const headers = new Headers(options.headers || {});
      if (admin) {
        const {data, error} = await client.auth.getSession();
        if (error || !data?.session?.access_token) throw new Error('Jelentkezz be újra.');
        headers.set('Authorization', 'Bearer ' + data.session.access_token);
      }
      const res = await fetch(endpoint(route, params), {...options, headers, cache:'no-store'});
      if (!res.ok) {
        let detail;
        try { detail = (await res.json()).error; } catch {}
        throw new Error(detail || 'Tárhelyhiba: HTTP ' + res.status);
      }
      return {data: blob ? await res.blob() : await res.json(), error:null};
    } catch (error) {
      return {data:null, error};
    }
  }
  return {
    async list(folder = '') {
      const result = await call('/list', {prefix:folder});
      if (Array.isArray(result.data)) result.data = result.data.filter(f => f.name !== '.emptyFolderPlaceholder');
      return result;
    },
    getPublicUrl(path) { return {data:{publicUrl:MEDIA + '/' + encodePath(path)}}; },
    download(path) { return call('/file', {path}, {}, false, true); },
    info(path) { return call('/info', {path}, {}, true); },
    upload(path, body, options = {}) {
      return call('/upload', {path, upsert:String(!!options.upsert)},
        {method:'PUT', headers:{'Content-Type':options.contentType || body.type || 'application/octet-stream'}, body}, true);
    },
    remove(paths) {
      // Supabase-created empty folder placeholders are hidden in the UI;
      // remove those as well when the administrator deletes a folder marker.
      const keys = [...new Set(paths.flatMap(p => p.endsWith('/.keep') ? [p,p.slice(0,-5)+'.emptyFolderPlaceholder'] : [p]))];
      return call('/remove', {}, {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({paths:keys})}, true);
    }
  };
}
