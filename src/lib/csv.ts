/** Reads CSV text: quotes, commas, tabs or semicolons, and any line ending. */
export function parseCsv(text: string): string[][] {
  const input = text.replace(/^\uFEFF/, '');
  const head = input.slice(0, input.search(/[\r\n]|$/));
  const comma =
    [',', ';', '\t'].sort(
      (a, b) => head.split(b).length - head.split(a).length
    )[0] ?? ',';
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < input.length; i++) {
    const c = input[i]!;
    if (quoted) {
      if (c !== '"') cell += c;
      else if (input[i + 1] === '"') {
        cell += '"';
        i++;
      } else quoted = false;
    } else if (c === '"' && cell === '') quoted = true;
    else if (c === comma) {
      row.push(cell);
      cell = '';
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && input[i + 1] === '\n') i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else cell += c;
  }
  if (cell !== '' || row.length) rows.push([...row, cell]);
  return rows
    .map((r) => r.map((c) => unguard(c.trim())))
    .filter((r) => r.some((c) => c !== ''));
}

// Spreadsheets run a cell that starts with one of these as a formula.
const FORMULA = /^[=+\-@\t\r\n＝＋－＠]/;

/** An apostrophe in front makes a spreadsheet show the text and not run it. */
const guard = (value: string) =>
  FORMULA.test(value.trimStart()) || FORMULA.test(value) ? `'${value}` : value;
const unguard = (value: string) =>
  value.startsWith("'") && FORMULA.test(value.slice(1)) ? value.slice(1) : value;

export function toCsv(rows: (string | number | null | undefined)[][]) {
  return (
    '\uFEFF' +
    rows
      .map((row) =>
        row
          .map((value) => {
            const text =
              typeof value === 'number' ? String(value) : guard(value ?? '');
            return /[",;\t\r\n]/.test(text)
              ? `"${text.replaceAll('"', '""')}"`
              : text;
          })
          .join(',')
      )
      .join('\r\n') +
    '\r\n'
  );
}
