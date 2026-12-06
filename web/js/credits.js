// fb4-polish: the join screen's credits line, read from web/assets/models/CREDITS.md (the single source; players never
// see that file). Owner rule, firm: NO SPOILERS. The line names only authors and licences, never a model's title, a file,
// a venue or what a model is. Pure and DOM-free: server/server.mjs parses the file at start, the tests read it too.

// { authors, licences } in the order CREDITS.md first names them. An author is bold after "by" (**Quaternius**);
// a licence is the text of a creativecommons.org link ([CC0 1.0](https://creativecommons.org/...)).
export function parseCredits(md) {
  const uniq = re => [...new Set([...md.matchAll(re)].map(m => m[1].trim()))];
  return {
    authors: uniq(/\bby \*\*([^*"“]+)\*\*/g),
    licences: uniq(/\[([^\]]+)\]\(https?:\/\/creativecommons\.org\/[^)]*\)/g),
  };
}

// "3D models and textures: Quaternius, Eric Wilson, Rob Tuytel (CC0 1.0 / CC BY 3.0)", or '' when there is nothing to credit
// (fb4-skin: the karambit's photo textures made the label "and textures").
export function creditsLine({ authors, licences }) {
  if (!authors.length) return '';
  return `3D models and textures: ${authors.join(', ')}${licences.length ? ` (${licences.join(' / ')})` : ''}`;
}
