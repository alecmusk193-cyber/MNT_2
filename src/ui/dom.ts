type Child = Node | string | number | false | null | undefined;
type Props = Record<string, unknown>;

/** Tạo phần tử; chữ luôn đi qua text node nên không chèn được HTML. */
export function h<K extends keyof HTMLElementTagNameMap>(
  tag: K, props: Props = {}, ...children: (Child | Child[])[]
): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v as EventListener);
    else if (k === 'class') el.className = String(v);
    else if (k === 'value' || k === 'checked' || k === 'disabled') (el as unknown as Props)[k] = v;
    else el.setAttribute(k, v === true ? '' : String(v));
  }
  for (const c of children.flat()) if (c !== null && c !== undefined && c !== false) el.append(c instanceof Node ? c : String(c));
  return el;
}

/** Đổi *đậm* thành <strong>, giữ mọi thứ khác là chữ thường. */
export function rich(text: string): Node[] {
  return text.split(/\*+([^*]+)\*+/g).map((t, i) => (i % 2 ? h('strong', {}, t) : document.createTextNode(t)));
}
