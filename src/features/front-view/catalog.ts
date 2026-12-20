interface Profile {
  width: number;
  height: number;
  profile: string;
}

// Side profiles face left, with the wall on the right. Coordinates are in cm.
const entries = [
  ['toilet', {
    width: 71,
    height: 80,
    profile: `
      <path d="M49 4Q49 1 52 1H68Q71 1 71 4L69 43H52Z"/>
      <path d="M49 6H71"/>
      <path d="M30 60Q31 68 25 77Q23 80 27 80H64Q67 80 66 77Q62 65 64 49H47Z"/>
      <path d="M1 43H69V48Q69 52 65 52H54C49 52 48 64 31 64C15 64 3 56 1 43Z"/>
      <path d="M0 43Q0 38 6 38H46Q51 38 52 43Z"/>`
  }]
] as const satisfies readonly (readonly [string, Profile])[];

export type FixtureType = typeof entries[number][0];
export const fixtureCatalog = new Map<FixtureType, Profile>(entries);
