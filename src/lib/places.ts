/**
 * Named public places a report can reference. A fixed list keeps location input
 * structured (no free-text geocoding, no extra billing) and doubles as the list
 * of safe, staffed handover points.
 */
export interface Place {
  id: string;
  name: string;
  lat: number;
  lng: number;
  /** Staffed, well-lit public spot suitable for returning an item. */
  safeHandover: string;
}

export const PLACES: readonly Place[] = [
  {
    id: "hitec-metro",
    name: "HITEC City Metro Station",
    lat: 17.4474,
    lng: 78.3762,
    safeHandover: "Metro customer care desk, concourse level",
  },
  {
    id: "inorbit-mall",
    name: "Inorbit Mall, Madhapur",
    lat: 17.4344,
    lng: 78.3866,
    safeHandover: "Mall security desk, ground floor main entrance",
  },
  {
    id: "durgam-lake",
    name: "Durgam Cheruvu Lake Park",
    lat: 17.4303,
    lng: 78.3887,
    safeHandover: "Park ticket counter by the main gate",
  },
  {
    id: "gachibowli-stadium",
    name: "Gachibowli Stadium",
    lat: 17.4448,
    lng: 78.3483,
    safeHandover: "Stadium gate 1 security cabin",
  },
  {
    id: "kondapur-library",
    name: "Kondapur Public Library",
    lat: 17.4632,
    lng: 78.3632,
    safeHandover: "Library front desk",
  },
  {
    id: "secunderabad-station",
    name: "Secunderabad Railway Station",
    lat: 17.4344,
    lng: 78.5013,
    safeHandover: "Railway Protection Force help desk, platform 1",
  },
  {
    id: "charminar",
    name: "Charminar",
    lat: 17.3616,
    lng: 78.4747,
    safeHandover: "Tourist police booth at the monument",
  },
  {
    id: "rgia-airport",
    name: "Rajiv Gandhi International Airport",
    lat: 17.2403,
    lng: 78.4294,
    safeHandover: "Airport lost property office, arrivals hall",
  },
];

/** Place ids as the non-empty tuple `z.enum` requires (PLACES is a non-empty literal list). */
export const PLACE_IDS = PLACES.map((p) => p.id) as [string, ...string[]];

/** Look up a named place by id. */
export function getPlace(id: string): Place | undefined {
  return PLACES.find((p) => p.id === id);
}
