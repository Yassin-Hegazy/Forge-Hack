/** How each character is drawn. Purely visual, so it lives client-side. */
export type HairStyle = "short" | "buzz" | "curly" | "long" | "bob" | "bun";

export interface FaceLook {
  skin: string;
  hair: string;
  hairStyle: HairStyle;
  shirt: string;
  glasses?: boolean;
  beard?: boolean;
}

const LOOKS: Record<string, FaceLook> = {
  "maya-chen": { skin: "#F1CBA7", hair: "#1E1A18", hairStyle: "bob", shirt: "#3B5B8C" },
  "tariq-mansour": { skin: "#C68E64", hair: "#2A1D15", hairStyle: "short", shirt: "#2F3A40", beard: true },
  "devon-brooks": { skin: "#8D5A3B", hair: "#1A1210", hairStyle: "buzz", shirt: "#3C7A63" },
  "nadia-al-khatib": { skin: "#D9A47E", hair: "#2B1C14", hairStyle: "long", shirt: "#5A3E6E" },
  "chloe-park": { skin: "#F3D2B3", hair: "#3A2A22", hairStyle: "bun", shirt: "#C9845B" },
  "samir-haddad": { skin: "#C99470", hair: "#261A12", hairStyle: "curly", shirt: "#4E5D3A", beard: true },
  "omar-farouk": { skin: "#B98058", hair: "#1E1410", hairStyle: "short", shirt: "#4A5568", glasses: true },
  "elena-morales": { skin: "#E0AC85", hair: "#4A2E1E", hairStyle: "bun", shirt: "#7A3B3B" },
  "rachel-kim": { skin: "#F0CDAB", hair: "#141010", hairStyle: "long", shirt: "#2E6F8E" },
  "karim-zaki": { skin: "#B07A55", hair: "#8E8A86", hairStyle: "short", shirt: "#3A3F55", glasses: true, beard: true },
};

const FALLBACK: FaceLook = { skin: "#D8A983", hair: "#2A2220", hairStyle: "short", shirt: "#4A5568" };

export function lookFor(characterId: string): FaceLook {
  return LOOKS[characterId] ?? FALLBACK;
}
