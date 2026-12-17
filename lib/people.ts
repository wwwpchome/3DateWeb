import type { BodyStyle, Crop, Gender, HairStyle } from "./types";

export type PersonProfile = {
  name: string;
  gender: Gender;
  body: BodyStyle;
  outfit: string;
  hair: HairStyle;
  tags: string[];
  crop: Crop;
};

export const SAMPLE_A: PersonProfile = {
  name: "林晓舟",
  gender: "female",
  body: "slim",
  outfit: "#c65b4a",
  hair: "long",
  tags: ["温柔", "文艺"],
  crop: { zoom: 1.08, x: 0, y: 0.02 },
};

export const SAMPLE_B: PersonProfile = {
  name: "周予白",
  gender: "male",
  body: "standard",
  outfit: "#2c4c72",
  hair: "short",
  tags: ["幽默", "阳光"],
  crop: { zoom: 1.1, x: 0, y: 0 },
};
