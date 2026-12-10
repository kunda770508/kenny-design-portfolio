const libraries = new Map();

export function loadLibrary(path, globalName) {
  if (window[globalName]) return Promise.resolve(window[globalName]);
  if (!libraries.has(path)) {
    const script=document.createElement('script');
    script.src=new URL(path,import.meta.url).href;
    const ready=new Promise((resolve,reject)=>{
      script.onload=()=>resolve(window[globalName]);
      script.onerror=()=>{libraries.delete(path); script.remove(); reject(new Error(path));};
    });
    libraries.set(path,ready);
    document.head.append(script);
  }
  return libraries.get(path);
}
