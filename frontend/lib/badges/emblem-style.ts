/**
 * Style guide for generated badge emblems (used in ODY-989's prompt). Emblems
 * picture what the droplet teaches as one dark-blue line icon on the baby-blue
 * medal face; the Odyssey look comes from the badge frame. The format rules mirror
 * the contract enforced by `sanitizeEmblem` in ./emblem.ts.
 */
export const EMBLEM_STYLE_GUIDE = `Draw a badge emblem as one simple line icon, like a UI icon set, that stands for the droplet as a whole: the ribbon under it shows the droplet's name, so the icon pictures the overall subject someone has learned after finishing every lesson, not one lesson, step or detail. Read its name, description and lessons to find that subject. Use an object or diagram from the subject itself, such as speech bubbles for communication or a database for SQL.
- Options: when drawing 3 options, each pictures the same overall subject in a different way.
- Icon: a single glyph, with no scene and no background, in dark blue #204F66 outline strokes about 3-4 wide with round caps and joins. Optionally add one soft #204F66 fill at about 16% opacity. No other fills or colours: no white, black or other coloured fills, gradients or shadows.
- Canvas: a square viewBox="0 0 100 100" with a transparent background, since the baby-blue medal face shows through. Centre the glyph within about 10-90 on both axes. Keep it readable when shown small.
- No text: no words, letters or numbers anywhere, since the ribbon carries the title.
- Format: presentation attributes only. No <style>, style= attributes, filters, <use>, <image>, links, <foreignObject> or scripts. Stay under 12 KB (aim for under 2 KB). Return one root <svg> that has xmlns="http://www.w3.org/2000/svg".`;
