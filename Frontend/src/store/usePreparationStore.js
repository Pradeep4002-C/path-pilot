import { create } from "zustand";
import { axiosInstance, requestError } from "../lib/axios.js";

const empty = { pending: false, error: "", data: null };
const initial = { catalog: empty, practice: empty, applicationSummary: empty, bookmarks: empty };
let revision = 0;
const latestRead = new Map();

export const usePreparationStore = create((set, get) => {
  async function load(key, read, force = false) {
    if (!force && (get()[key].pending || get()[key].data !== null)) return;
    const token = revision;
    const readId = Symbol(key);
    latestRead.set(key, readId);
    const stillCurrent = () => token === revision && latestRead.get(key) === readId;
    set((state) => ({ [key]: { ...state[key], error: "", pending: true } }));
    try {
      const data = await read();
      if (stillCurrent()) set({ [key]: { data, error: "", pending: false } });
    } catch (error) {
      if (stillCurrent()) set((state) => ({ [key]: { ...state[key], error: requestError(error, "Could not load preparation data"), pending: false } }));
    } finally {
      if (stillCurrent()) latestRead.delete(key);
    }
  }
  const read = (url) => axiosInstance.get(url).then(({ data }) => data);

  return {
    ...initial,
    reset: () => { revision++; latestRead.clear(); set(initial); },
    loadCatalog: () => load("catalog", () => read("/interviews/catalog")),
    loadPractice: (force) => load("practice", () => read("/interviews/progress"), force),
    loadApplicationSummary: (force) => load("applicationSummary", () => read("/applications/summary"), force),
    loadBookmarks: (force) => load("bookmarks", async () => {
      const ids = [];
      const token = revision;
      let page = 1;
      let more = true;
      while (more && token === revision) {
        const data = await read(`/bookmarks?page=${page++}`);
        ids.push(...data.ids);
        more = data.hasMore;
      }
      return ids;
    }, force),
    setBookmark: (id, saved) => {
      const { bookmarks } = get();
      if (bookmarks.data !== null) {
        const others = bookmarks.data.filter((key) => key !== id);
        set({ bookmarks: { ...bookmarks, data: saved ? [...others, id] : others } });
      }
      if (bookmarks.pending) void get().loadBookmarks(true);
    },
    applyPractice: (row) => {
      const { practice } = get();
      if (practice.data !== null) {
        set({ practice: { ...practice, data: [row, ...practice.data.filter((item) => item.questionId !== row.questionId)] } });
      }
      if (practice.pending) void get().loadPractice(true);
    },
  };
});
