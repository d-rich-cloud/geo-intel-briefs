import type { SourceDef } from "./types";

/** Public RSS / Atom feeds only. Unclassified open-source collection. */
export const SOURCES: SourceDef[] = [
  // News compilers
  {
    id: "bbc-world",
    name: "BBC World",
    url: "https://feeds.bbci.co.uk/news/world/rss.xml",
    lane: "news",
  },
  {
    id: "guardian-world",
    name: "The Guardian World",
    url: "https://www.theguardian.com/world/rss",
    lane: "news",
  },
  {
    id: "aljazeera",
    name: "Al Jazeera",
    url: "https://www.aljazeera.com/xml/rss/all.xml",
    lane: "news",
  },
  {
    id: "npr-world",
    name: "NPR World",
    url: "https://feeds.npr.org/1004/rss.xml",
    lane: "news",
  },
  {
    id: "dw-world",
    name: "Deutsche Welle",
    url: "https://rss.dw.com/rdf/rss-en-world",
    lane: "news",
  },
  {
    id: "france24",
    name: "France 24",
    url: "https://www.france24.com/en/rss",
    lane: "news",
  },
  {
    id: "google-world",
    name: "Google News World",
    url: "https://news.google.com/rss/headlines/section/topic/WORLD?hl=en-US&gl=US&ceid=US:en",
    lane: "news",
  },
  {
    id: "ap-google",
    name: "AP via Google News",
    url: "https://news.google.com/rss/search?q=site:apnews.com+when:1d&hl=en-US&gl=US&ceid=US:en",
    lane: "news",
  },
  {
    id: "reuters-google",
    name: "Reuters via Google News",
    url: "https://news.google.com/rss/search?q=site:reuters.com+when:1d&hl=en-US&gl=US&ceid=US:en",
    lane: "news",
  },

  // OSINT / analysis
  {
    id: "bellingcat",
    name: "Bellingcat",
    url: "https://www.bellingcat.com/feed/",
    lane: "osint",
  },
  {
    id: "crisis-group",
    name: "International Crisis Group",
    url: "https://www.crisisgroup.org/rss.xml",
    lane: "osint",
  },
  {
    id: "reliefweb",
    name: "ReliefWeb",
    url: "https://reliefweb.int/updates/rss.xml",
    lane: "osint",
  },
  {
    id: "acled",
    name: "ACLED",
    url: "https://acleddata.com/feed/",
    lane: "osint",
  },
  {
    id: "cfr",
    name: "Council on Foreign Relations",
    url: "https://www.cfr.org/rss.xml",
    lane: "osint",
  },
  {
    id: "war-on-rocks",
    name: "War on the Rocks",
    url: "https://warontherocks.com/feed/",
    lane: "osint",
  },

  // Leader / institution statements
  {
    id: "un-news",
    name: "UN News",
    url: "https://news.un.org/feed/subscribe/en/news/all/rss.xml",
    lane: "statement",
  },
  {
    id: "white-house",
    name: "White House",
    url: "https://www.whitehouse.gov/news/feed/",
    lane: "statement",
  },
  {
    id: "state-dept",
    name: "U.S. State Department",
    url: "https://www.state.gov/rss-feed/press-releases/feed/",
    lane: "statement",
  },
  {
    id: "nato",
    name: "NATO",
    url: "https://www.nato.int/cps/en/natohq/news.htm?selectedLocale=en&output=rss",
    lane: "statement",
  },
  {
    id: "eu-commission",
    name: "European Commission",
    url: "https://ec.europa.eu/commission/presscorner/api/rss?language=en",
    lane: "statement",
  },
  {
    id: "uk-gov",
    name: "UK Government",
    url: "https://www.gov.uk/search/news-and-communications.atom",
    lane: "statement",
  },
  {
    id: "leaders-google",
    name: "Leader remarks (compiled)",
    url: "https://news.google.com/rss/search?q=%22said%22+OR+%22announced%22+(president+OR+%22prime+minister%22+OR+%22secretary-general%22)+when:1d&hl=en-US&gl=US&ceid=US:en",
    lane: "statement",
  },

  // Dissent / rights / opposition commentary
  {
    id: "hrw",
    name: "Human Rights Watch",
    url: "https://www.hrw.org/rss",
    lane: "dissent",
  },
  {
    id: "amnesty",
    name: "Amnesty International",
    url: "https://www.amnesty.org/en/rss/",
    lane: "dissent",
  },
  {
    id: "ohchr",
    name: "UN Human Rights",
    url: "https://www.ohchr.org/en/rss.xml",
    lane: "dissent",
  },
  {
    id: "dissent-google",
    name: "Dissent & opposition (compiled)",
    url: "https://news.google.com/rss/search?q=(protest+OR+opposition+OR+condemned+OR+denounced+OR+%22human+rights%22)+when:1d&hl=en-US&gl=US&ceid=US:en",
    lane: "dissent",
  },

  // Markets / oil
  {
    id: "oilprice",
    name: "OilPrice",
    url: "https://oilprice.com/rss/main",
    lane: "oil",
  },
  {
    id: "eia",
    name: "EIA Today in Energy",
    url: "https://www.eia.gov/rss/todayinenergy.xml",
    lane: "oil",
  },
  {
    id: "ft-markets",
    name: "MarketWatch Top",
    url: "https://feeds.content.dowjones.io/public/rss/mw_topstories",
    lane: "markets",
  },
  {
    id: "bbc-business",
    name: "BBC Business",
    url: "https://feeds.bbci.co.uk/news/business/rss.xml",
    lane: "markets",
  },
];
