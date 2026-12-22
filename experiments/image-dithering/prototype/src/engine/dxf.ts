import { boundsOf, type Outline } from "./trace";

export type Unit = "mm" | "in";

/** $INSUNITS: the file's unit label. Laser software may ignore it, so the page names the unit too. */
const INSUNITS: Record<Unit, number> = { mm: 4, in: 1 };

/**
 * Outlines → an AutoCAD 2000 (AC1015) DXF, the oldest version that carries a unit label.
 * `width` is the finished width of the outlines themselves, in `unit`: blank margins around them
 * don't count. The drawing starts at (0, 0), and Y is flipped because DXF's Y points up.
 *
 * AC1015 needs more than entities: tables, the two layout blocks and a root dictionary, each with
 * a unique handle. Readers reject the file without them.
 */
export function writeDxf(outlines: Outline[], { width, unit }: { width: number; unit: Unit }): string {
  const b = boundsOf(outlines);
  if (!b) throw new Error("No outlines to write");
  const scale = width / (b.maxX - b.minX);
  const height = (b.maxY - b.minY) * scale;

  const out: string[] = [];
  const put = (...pairs: (string | number)[]) => {
    for (let i = 0; i < pairs.length; i += 2) out.push(String(pairs[i]), String(pairs[i + 1]));
  };
  // At most 6 decimals: a millionth of a millimetre or inch. Never exponent notation or "-0".
  const num = (n: number) => String(Number(n.toFixed(6)) + 0);

  let last = 0;
  const handle = () => (++last).toString(16).toUpperCase();
  const modelSpace = handle(), paperSpace = handle(), rootDict = handle(), groupDict = handle();

  const section = (name: string, fill: () => void) => { put(0, "SECTION", 2, name); fill(); put(0, "ENDSEC"); };
  const table = (name: string, count: number, fill: (owner: string) => void) => {
    const h = handle();
    put(0, "TABLE", 2, name, 5, h, 330, 0, 100, "AcDbSymbolTable", 70, count);
    if (name === "DIMSTYLE") put(100, "AcDbDimStyleTable");
    fill(h);
    put(0, "ENDTAB");
  };
  const record = (type: string, owner: string, subclass: string, name: string, h = handle()) =>
    put(0, type, 5, h, 330, owner, 100, "AcDbSymbolTableRecord", 100, subclass, 2, name);

  section("TABLES", () => {
    table("VPORT", 0, () => {});
    table("LTYPE", 3, (t) => {
      for (const name of ["ByBlock", "ByLayer", "Continuous"]) {
        record("LTYPE", t, "AcDbLinetypeTableRecord", name);
        put(70, 0, 3, "", 72, 65, 73, 0, 40, 0);
      }
    });
    table("LAYER", 1, (t) => {
      record("LAYER", t, "AcDbLayerTableRecord", "0");
      put(70, 0, 62, 7, 6, "Continuous");
    });
    table("STYLE", 1, (t) => {
      record("STYLE", t, "AcDbTextStyleTableRecord", "Standard");
      put(70, 0, 40, 0, 41, 1, 50, 0, 71, 0, 42, 1, 3, "txt", 4, "");
    });
    table("VIEW", 0, () => {});
    table("UCS", 0, () => {});
    table("APPID", 1, (t) => { record("APPID", t, "AcDbRegAppTableRecord", "ACAD"); put(70, 0); });
    table("DIMSTYLE", 0, () => {});
    table("BLOCK_RECORD", 2, (t) => {
      record("BLOCK_RECORD", t, "AcDbBlockTableRecord", "*Model_Space", modelSpace);
      record("BLOCK_RECORD", t, "AcDbBlockTableRecord", "*Paper_Space", paperSpace);
    });
  });

  section("BLOCKS", () => {
    for (const [name, owner] of [["*Model_Space", modelSpace], ["*Paper_Space", paperSpace]]) {
      put(0, "BLOCK", 5, handle(), 330, owner, 100, "AcDbEntity", 8, "0", 100, "AcDbBlockBegin");
      put(2, name, 70, 0, 10, 0, 20, 0, 30, 0, 3, name, 1, "");
      put(0, "ENDBLK", 5, handle(), 330, owner, 100, "AcDbEntity", 8, "0", 100, "AcDbBlockEnd");
    }
  });

  section("ENTITIES", () => {
    for (const o of outlines) {
      put(0, "LWPOLYLINE", 5, handle(), 330, modelSpace, 100, "AcDbEntity", 8, "0", 100, "AcDbPolyline");
      put(90, o.length, 70, 1); // 70 = 1: closed
      for (const [x, y] of o) put(10, num((x - b.minX) * scale), 20, num((b.maxY - y) * scale));
    }
  });

  section("OBJECTS", () => {
    put(0, "DICTIONARY", 5, rootDict, 330, 0, 100, "AcDbDictionary", 281, 1, 3, "ACAD_GROUP", 350, groupDict);
    put(0, "DICTIONARY", 5, groupDict, 330, rootDict, 100, "AcDbDictionary", 281, 1);
  });
  put(0, "EOF");

  // The header comes first in the file but names the next free handle, so it's written last.
  const rest = out.splice(0);
  section("HEADER", () => {
    put(9, "$ACADVER", 1, "AC1015", 9, "$HANDSEED", 5, (last + 1).toString(16).toUpperCase());
    put(9, "$INSUNITS", 70, INSUNITS[unit], 9, "$MEASUREMENT", 70, unit === "mm" ? 1 : 0);
    put(9, "$EXTMIN", 10, 0, 20, 0, 30, 0, 9, "$EXTMAX", 10, num(width), 20, num(height), 30, 0);
  });
  return [...out, ...rest].join("\r\n") + "\r\n";
}
