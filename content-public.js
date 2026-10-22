(() => {
  const fallbackFiles = { recipe: "recipes.json", video: "video.json", project: "projects.json" };

  async function readLegacyContent(type) {
    try {
      const response = await fetch(fallbackFiles[type], { cache: "no-store" });
      if (!response.ok) return [];
      const entries = await response.json();
      return Array.isArray(entries) ? entries : [];
    } catch {
      return [];
    }
  }

  async function readLegacyTiles() {
    try {
      const response = await fetch("site-settings.json", { cache: "no-store" });
      if (!response.ok) return {};
      const tiles = (await response.json()).socialTiles || {};
      if (tiles.currentRead && !tiles["current-read"])
        tiles["current-read"] = tiles.currentRead;
      return tiles;
    } catch {
      return {};
    }
  }

  window.readBlogContent = async (type) => {
    try {
      const client = await getPublicSupabase();
      const { data, error } = await client
        .from("site_content")
        .select("slug,content,status,publish_at")
        .eq("content_type", type)
        .in("status", ["published", "scheduled"])
        .order("created_at", { ascending: false });
      if (error) throw error;
      if (data?.length)
        return data.map((row) => ({ slug: row.slug, ...(row.content || {}) }));
    } catch {}
    return readLegacyContent(type);
  };

  window.readBlogQuote = async () => {
    try {
      const client = await getPublicSupabase();
      const { data, error } = await client
        .from("site_content")
        .select("content")
        .eq("content_type", "tile")
        .eq("slug", "homepage-quote")
        .in("status", ["published", "scheduled"])
        .maybeSingle();
      if (error) throw error;
      return data?.content || null;
    } catch {
      return null;
    }
  };

  window.readBlogTiles = async () => {
    const legacyTiles = await readLegacyTiles();
    try {
      const client = await getPublicSupabase();
      const { data, error } = await client
        .from("site_content")
        .select("slug,content,status,publish_at")
        .eq("content_type", "tile")
        .neq("slug", "homepage-quote")
        .in("status", ["published", "scheduled"]);
      if (error) throw error;
      const savedTiles = Object.fromEntries(
        (data || []).map((row) => [
          row.slug,
          { ...(legacyTiles[row.slug] || {}), ...(row.content || {}) },
        ]),
      );
      return { ...legacyTiles, ...savedTiles };
    } catch {
      return legacyTiles;
    }
  };
})();