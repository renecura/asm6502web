const MEMORY_SIZE = 0x10000;

export function Memory() {

  const mem = new Uint8Array(MEMORY_SIZE);

  // El bus de direcciones del 6502 es de 16 bits: las direcciones "dan la vuelta"
  const wrap = (addr) => addr & 0xFFFF;

  function get(addr) {
    return mem[wrap(addr)];
  }

  // Uint8Array ya recorta el valor a 8 bits; el "& 0xFF" deja la intención explícita
  function set(addr, val) {
    mem[wrap(addr)] = val & 0xFF;
  }

  // Little-endian: el byte bajo va primero
  function getWord(addr) {
    return get(addr) | (get(addr + 1) << 8);
  }

  // Copia un bloque, p. ej. el campo `asm` de una instrucción ensamblada
  function load(addr, bytes) {
    bytes.forEach((byte, i) => set(addr + i, byte));
  }

  function reset() {
    mem.fill(0);
  }

  const hex = (value, digits = 2) => value.toString(16).toUpperCase().padStart(digits, "0");   // fuera de Memory(), arriba del archivo

  // Una página (256 bytes) como texto: 16 líneas de 16 bytes, con su dirección
  function printPage(number) {
    const start = (number & 0xFF) << 8;
    const lines = [];

    for (let row = 0; row < 256; row += 16) {
      const bytes = Array.from({ length: 16 }, (_, i) => hex(get(start + row + i)));
      lines.push(`${hex(start + row, 4)}: ${bytes.join(" ")}`);
    }

    return lines.join("\n");
  }

  return { get, set, getWord, load, reset, printPage };
}