import { create } from "zustand";
import { axiosInstance, requestError } from "../lib/axios.js";

const empty = { pending: false, error: "", data: null };
const initial = { catalog: empty, practice: empty, applicationSummary: empty, bookmarks: empty };
let revision = 0;

export const usePreparationStore = create((set, get) => {
  async function load(key, read, force = false) {
    if (get()[key].pending || (get()[key].data !== null && !force)) return;
    const token = revision;
    set((state) => ({ [key]: { ...state[key], error: "", pending: true } }));
    try {
      const data = await read();
      if (token === revision) set({ [key]: { data, error: "", pending: false } });
    } catch (error) {
      if (token === revision) set((state) => ({ [key]: { ...state[key], error: requestError(error, "Could not load preparation data"), pending: false } }));
    }
  }
  const read = (url) => axiosInstance.get(url).then(({ data }) => data);

  return {
    ...initial,
    reset: () => { revision++; set(initial); },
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
    setBookmark: (id, saved) => set((state) => {
      if (state.bookmarks.data === null) return {};
      const others = state.bookmarks.data.filter((key) => key !== id);
      return { bookmarks: { ...state.bookmarks, data: saved ? [...others, id] : others } };
    }),
    applyPractice: (row) => set((state) => {
      if (state.practice.data === null) return {};
      return { practice: { ...state.practice, data: [row, ...state.practice.data.filter((item) => item.questionId !== row.questionId)] } };
    }),
  };
});
