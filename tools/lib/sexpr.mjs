// Basit S-ifadesi ayrıştırıcı (KiCad dosyaları için)
export function parseSexpr(src) {
  let i = 0;
  const n = src.length;
  const isWs = (c) => c === ' ' || c === '\n' || c === '\r' || c === '\t';
  const ws = () => { while (i < n && isWs(src[i])) i++; };
  function atom() {
    if (src[i] === '"') {
      let s = ''; i++;
      while (i < n && src[i] !== '"') {
        if (src[i] === '\\') { i++; s += src[i] === 'n' ? '\n' : src[i]; } else s += src[i];
        i++;
      }
      i++;
      return { s };
    }
    let s = '';
    while (i < n && !isWs(src[i]) && src[i] !== '(' && src[i] !== ')') s += src[i++];
    return s;
  }
  function list() {
    i++;
    const out = [];
    for (;;) {
      ws();
      if (i >= n) return out;
      if (src[i] === ')') { i++; return out; }
      out.push(src[i] === '(' ? list() : atom());
    }
  }
  ws();
  return list();
}
export const str = (a) => (a && typeof a === 'object' && 's' in a ? a.s : a);
export const find = (lst, name) => lst.find((x) => Array.isArray(x) && x[0] === name);
export const findAll = (lst, name) => lst.filter((x) => Array.isArray(x) && x[0] === name);
