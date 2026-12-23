/** Saves data the browser already has as a file. */
export function downloadBlob(name: string, blob: Blob) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadText(name: string, text: string) {
  downloadBlob(name, new Blob([text], { type: 'text/csv;charset=utf-8' }));
}
