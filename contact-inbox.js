document.addEventListener("DOMContentLoaded", () => {
  const form = document.querySelector("#contact-form");
  if (!form) return;
  const status = document.querySelector("#contact-status"),
    button = form.querySelector('button[type="submit"]');
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (form.elements.website.value) return;
    const values = Object.fromEntries(new FormData(form));
    button.disabled = true;
    status.textContent = "Sending your message…";
    try {
      const configResponse = await fetch("backend-config.json", {
        cache: "no-store",
      });
      if (!configResponse.ok)
        throw new Error("The private inbox is not connected yet.");
      const config = await configResponse.json();
      if (
        !config.supabaseUrl?.startsWith("https://") ||
        !config.publishableKey ||
        config.publishableKey.includes("YOUR_")
      )
        throw new Error("The private inbox is not connected yet.");
      if (!window.supabase?.createClient)
        throw new Error(
          "The message service did not load. Please try again later.",
        );
      const client = window.supabase.createClient(
        config.supabaseUrl,
        config.publishableKey,
      );
      const { error } = await client
        .from("contact_messages")
        .insert({
          name: values.name.trim(),
          email: values.email.trim(),
          message: values.message.trim(),
        });
      if (error) throw error;
      form.reset();
      status.textContent =
        "Thank you. Your message has been sent to the blog owner’s private inbox.";
    } catch (error) {
      status.textContent =
        error.message ||
        "Your message could not be sent. Please try again later.";
    } finally {
      button.disabled = false;
    }
  });
});
