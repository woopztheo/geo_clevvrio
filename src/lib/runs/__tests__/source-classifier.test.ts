import { describe, it, expect } from "vitest";
import { classifyDomain, classifyUrl, extractDomain } from "../source-classifier";

const OWN_DOMAIN = "ventilasjonsspesialisten.no";
const COMPETITOR_DOMAINS = ["aktivrens.no", "osloventilasjonsrens.no"];

describe("classifyDomain — own domain", () => {
  it("classifies exact own domain", () => {
    expect(classifyDomain("ventilasjonsspesialisten.no", OWN_DOMAIN)).toBe("own_domain");
  });

  it("classifies www variant of own domain", () => {
    expect(classifyDomain("www.ventilasjonsspesialisten.no", OWN_DOMAIN)).toBe("own_domain");
  });

  it("classifies subdomain of own domain", () => {
    expect(classifyDomain("blog.ventilasjonsspesialisten.no", OWN_DOMAIN)).toBe("own_domain");
  });
});

describe("classifyDomain — competitor domain", () => {
  it("classifies known competitor domain", () => {
    expect(classifyDomain("aktivrens.no", OWN_DOMAIN, COMPETITOR_DOMAINS)).toBe("competitor_domain");
  });

  it("classifies www variant of competitor domain", () => {
    expect(classifyDomain("www.aktivrens.no", OWN_DOMAIN, COMPETITOR_DOMAINS)).toBe("competitor_domain");
  });

  it("does not classify competitor domain without competitorDomains param", () => {
    const result = classifyDomain("aktivrens.no", OWN_DOMAIN);
    expect(result).not.toBe("competitor_domain");
  });
});

describe("classifyDomain — global review sites", () => {
  it("classifies g2.com as review_site", () => {
    expect(classifyDomain("g2.com")).toBe("review_site");
  });

  it("classifies trustpilot.com as review_site", () => {
    expect(classifyDomain("trustpilot.com")).toBe("review_site");
  });

  it("classifies trustpilot.no as review_site", () => {
    expect(classifyDomain("trustpilot.no")).toBe("review_site");
  });
});

describe("classifyDomain — Norwegian directories", () => {
  it("classifies finn.no as marketplace_directory", () => {
    expect(classifyDomain("finn.no")).toBe("marketplace_directory");
  });

  it("classifies 1881.no as marketplace_directory", () => {
    expect(classifyDomain("1881.no")).toBe("marketplace_directory");
  });

  it("classifies gulesider.no as marketplace_directory", () => {
    expect(classifyDomain("gulesider.no")).toBe("marketplace_directory");
  });

  it("classifies mittanbud.no as marketplace_directory", () => {
    expect(classifyDomain("mittanbud.no")).toBe("marketplace_directory");
  });

  it("classifies proff.no as marketplace_directory", () => {
    expect(classifyDomain("proff.no")).toBe("marketplace_directory");
  });
});

describe("classifyDomain — Norwegian news media", () => {
  it("classifies vg.no as news_media", () => {
    expect(classifyDomain("vg.no")).toBe("news_media");
  });

  it("classifies aftenposten.no as news_media", () => {
    expect(classifyDomain("aftenposten.no")).toBe("news_media");
  });

  it("classifies nrk.no as news_media", () => {
    expect(classifyDomain("nrk.no")).toBe("news_media");
  });

  it("classifies dn.no as news_media", () => {
    expect(classifyDomain("dn.no")).toBe("news_media");
  });

  it("classifies tu.no as news_media", () => {
    expect(classifyDomain("tu.no")).toBe("news_media");
  });
});

describe("classifyDomain — Norwegian government", () => {
  it("classifies brreg.no as government_official", () => {
    expect(classifyDomain("brreg.no")).toBe("government_official");
  });

  it("classifies arbeidstilsynet.no as government_official", () => {
    expect(classifyDomain("arbeidstilsynet.no")).toBe("government_official");
  });

  it("classifies skatteetaten.no as government_official", () => {
    expect(classifyDomain("skatteetaten.no")).toBe("government_official");
  });
});

describe("classifyDomain — reference wiki", () => {
  it("classifies wikipedia.org as reference_wiki", () => {
    expect(classifyDomain("wikipedia.org")).toBe("reference_wiki");
  });

  it("classifies snl.no as reference_wiki", () => {
    expect(classifyDomain("snl.no")).toBe("reference_wiki");
  });
});

describe("classifyDomain — social media", () => {
  it("classifies linkedin.com as social_media", () => {
    expect(classifyDomain("linkedin.com")).toBe("social_media");
  });

  it("classifies youtube.com as social_media", () => {
    expect(classifyDomain("youtube.com")).toBe("social_media");
  });
});

describe("classifyDomain — UGC", () => {
  it("classifies reddit.com as ugc_community", () => {
    expect(classifyDomain("reddit.com")).toBe("ugc_community");
  });

  it("classifies diskusjon.no as ugc_community", () => {
    expect(classifyDomain("diskusjon.no")).toBe("ugc_community");
  });
});

describe("classifyDomain — unknown", () => {
  it("returns unknown for unrecognized domain", () => {
    expect(classifyDomain("somerandombusiness.no")).toBe("unknown");
  });

  it("returns unknown for unknown international domain", () => {
    expect(classifyDomain("example.com")).toBe("unknown");
  });
});

describe("classifyUrl", () => {
  it("classifies from URL", () => {
    expect(classifyUrl("https://www.finn.no/eiendom/", OWN_DOMAIN)).toBe("marketplace_directory");
  });

  it("classifies docs URL as documentation", () => {
    expect(classifyUrl("https://docs.example.com/api")).toBe("documentation");
  });

  it("classifies own domain URL", () => {
    expect(classifyUrl("https://ventilasjonsspesialisten.no/priser", OWN_DOMAIN)).toBe("own_domain");
  });
});

describe("extractDomain", () => {
  it("extracts domain from URL", () => {
    expect(extractDomain("https://www.finn.no/eiendom/")).toBe("finn.no");
  });

  it("removes www prefix", () => {
    expect(extractDomain("https://www.vg.no/nyheter/")).toBe("vg.no");
  });

  it("returns input if not a URL", () => {
    expect(extractDomain("not-a-url")).toBe("not-a-url");
  });
});
