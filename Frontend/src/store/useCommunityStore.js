import { create } from "zustand";
import { axiosInstance, requestError } from "../lib/axios.js";

const initial = { posts: [], loading: false, saving: false, error: null };
let revision = 0;

const useCommunityStore = create((set, get) => {
  async function mutate(request, apply, fallback) {
    if (get().saving || get().loading) return false;
    const current = revision;
    set({ saving: true, error: null });
    try {
      const { data } = await request();
      if (current !== revision) return false;
      set(({ posts }) => ({ posts: apply(posts, data) }));
      return true;
    } catch (error) {
      if (current === revision) set({ error: requestError(error, fallback) });
      return false;
    } finally {
      if (current === revision) set({ saving: false });
    }
  }

  const replace = (posts, data) => posts.map((post) => post._id === data._id ? data : post);

  return {
    ...initial,
    reset: () => { revision++; set(initial); },
    fetchPosts: async () => {
      if (get().loading || get().saving) return;
      const current = revision;
      set({ loading: true, error: null });
      try {
        const { data } = await axiosInstance.get("/community/fetch");
        if (current === revision) set({ posts: data });
      } catch (error) {
        if (current === revision) set({ error: requestError(error, "Could not load discussions") });
      } finally {
        if (current === revision) set({ loading: false });
      }
    },
    createPost: (data) => mutate(() => axiosInstance.post("/community/create", data),
      (posts, post) => [post, ...posts], "Could not create the discussion"),
    updatePost: (id, data) => mutate(() => axiosInstance.put(`/community/update/${id}`, data), replace, "Could not edit the discussion"),
    deletePost: (id) => mutate(() => axiosInstance.delete(`/community/delete/${id}`),
      (posts) => posts.filter((post) => post._id !== id), "Could not delete the discussion"),
    toggleLike: (id) => mutate(() => axiosInstance.post(`/community/posts/${id}/like`), replace, "Could not update the like"),
    addComment: (id, content) => mutate(() => axiosInstance.post(`/community/add/${id}/comments`, { content }), replace, "Could not add the comment"),
  };
});

export default useCommunityStore;
