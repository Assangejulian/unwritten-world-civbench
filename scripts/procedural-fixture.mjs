// Exercise the original procedural parties when neither new LOD contains
// a usable skin. The primary GLB path is covered in figure-map-check.mjs.
export async function missingFigureSkins(page){
  // Horsemen now ship in the company catalogue, not the figure gallery.
  // Exercise both of their missing LODs as well as the missing figure skins.
  await page.route(/\/assets\/(?:figures\/[^/]+\/[^/]+|companies\/(?:field\/)?horseman)\.glb$/,route=>route.fulfill({
    contentType:'model/gltf+json',
    body:JSON.stringify({asset:{version:'2.0'},scene:0,scenes:[{nodes:[]}]})
  }));
  await page.addInitScript(()=>{
    window.awaitProceduralFallback=async(r,redraw)=>{
      const companies=r.civilians.companies,deadline=performance.now()+15000;
      while(companies.pending.size){
        if(performance.now()>deadline)throw Error('Figure LOD fallback stalled');
        await new Promise(resolve=>setTimeout(resolve,20));
      }
      if(!companies.failed.size)throw Error('No figure fallback requested');
      redraw();
      await r.civilians.pending;
    };
  });
}
