// The Living World: moments, the scripts. One table from moment id to its choreography, SCRIPTS[id](u, M, cast, F), in
// four files so none is long: the car park (-lot), the yard and snack shack (-yard), the fairway and pond (-field), the
// sky and the venue-only ones (-venue). Shared helpers are in momentscripts-kit.js.
import { SCRIPTS_LOT } from './momentscripts-lot.js';
import { SCRIPTS_YARD } from './momentscripts-yard.js';
import { SCRIPTS_FIELD } from './momentscripts-field.js';
import { SCRIPTS_VENUE } from './momentscripts-venue.js';

export const SCRIPTS = { ...SCRIPTS_LOT, ...SCRIPTS_YARD, ...SCRIPTS_FIELD, ...SCRIPTS_VENUE };
