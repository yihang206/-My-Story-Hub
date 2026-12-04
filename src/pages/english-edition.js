import { uid } from "../core/utils.js";

export async function englishEdition(ctx, view, id) {
  // Enforce the same permissions for deep links, without loading Chinese prose or drafts.
  if (view === "studio" || view === "insights") ctx.data.admin();
  if (view === "directory") await ctx.data.one("works", id);
  if (view === "reader") {
    const chapter = await ctx.data.one("chapters", id);
    const volume = await ctx.data.one("volumes", chapter.volume_id);
    await ctx.data.one("works", volume.work_id);
    return {
      html: `<div class="reader-page"><header class="reader-toolbar"><button data-route="directory/${uid(volume.work_id)}">Back to contents</button><span>English edition</span></header><article class="reader-content english-empty"><h1>English edition not yet published</h1><p>The English manuscript has not been added yet.</p><button type="button" data-language="zh">Read in Chinese</button></article></div>`,
    };
  }
  if (view === "home" || view === "library")
    return {
      html: `<section class="art-hero"><h2>${view === "home" ? "Let stories continue<br>in another form." : "A world within<br>every story."}</h2><p>${view === "home" ? "Turn the stories from games<br>into novels worth reading." : "Every book holds a world<br>waiting to unfold."}</p></section><section class="art-collection"><div class="art-heading"><div class="art-heading-main"><h2>The Bookshelf</h2></div></div><div class="art-books reader-books"><p class="art-empty">English edition not yet published.</p></div></section><section class="art-recent"><div class="art-heading"><div class="art-heading-main"><h2>${view === "home" ? "Recent Updates" : "All Books"}</h2></div></div><ul class="art-updates"><li class="art-empty">No English manuscripts have been published yet.</li></ul></section>`,
    };
  const titles = {
    directory: "Contents",
    studio: "Writer Studio",
    history: "My reading history",
    insights: "Reader insights",
  };
  const description =
    view === "studio"
      ? "English manuscripts have not been added yet. Your existing Chinese drafts are available in Chinese."
      : "The English edition has not been published yet.";
  return {
    html: `<article class="paper-page english-empty"><p class="eyebrow">ENGLISH EDITION</p><h2>${titles[view] || "English edition"}</h2><p>${description}</p><div class="actions"><button type="button" data-language="zh">Switch to Chinese</button><button data-route="library">Back to bookshelf</button></div></article>`,
  };
}
