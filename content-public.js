(() => {
  const fallbackFiles = { recipe: "recipes.json", video: "video.json", project: "projects.json" };
  window.readBlogContent = async (type) => {
    try {
      const client = await getPublicSupabase();
      const { data, error } = await client.from("site_content").select("slug,content,status,publish_at").eq("content_type", type).in("status", ["published", "scheduled"]).order("created_at", { ascending: false });
      if (error) throw error;
      return (data || []).map((row) => ({ slug: row.slug, ...(row.content || {}) }));
    } catch {
      try { const response = await fetch(fallbackFiles[type], { cache: "no-store" }); return response.ok ? await response.json() : []; } catch { return []; }
    }
  };
  window.readBlogTiles = async () => {
    try {
      const client = await getPublicSupabase();
      const { data, error } = await client.from("site_content").select("slug,content,status,publish_at").eq("content_type", "tile").in("status", ["published", "scheduled"]);
      if (error) throw error;
      if (data) return Object.fromEntries(data.map((row) => [row.slug, row.content || {}]));
    } catch {}
    try {
      const response = await fetch("site-settings.json", { cache: "no-store" });
      if (!response.ok) return {};
      const tiles = (await response.json()).socialTiles || {};
      if (tiles.currentRead && !tiles["current-read"]) tiles["current-read"] = tiles.currentRead;
      return tiles;
    } catch { return {}; }
  };
})();
