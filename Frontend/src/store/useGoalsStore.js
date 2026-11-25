import { create } from "zustand";
import { axiosInstance, requestError } from "../lib/axios.js";
import toast from "react-hot-toast";

const initial = { goals: [], isLoading: false, saving: false, error: null };
let revision = 0;

export const useGoalsStore = create((set, get) => {
  async function save(request, apply, message) {
    if (get().saving || get().isLoading) return false;
    const current = revision;
    set({ saving: true, error: null });
    try {
      const { data } = await request();
      if (current !== revision) return false;
      set(({ goals }) => ({ goals: apply(goals, data) }));
      toast.success(message);
      return data;
    } catch (error) {
      if (current === revision) set({ error: requestError(error, "Could not save the goal") });
      return false;
    } finally {
      if (current === revision) set({ saving: false });
    }
  }

  const replace = (goals, data) => goals.map((goal) => goal._id === data._id ? data : goal);

  return {
    ...initial,
    reset: () => { revision++; set(initial); },
    fetchGoals: async () => {
      if (get().isLoading || get().saving) return;
      const current = revision;
      set({ isLoading: true, error: null });
      try {
        const { data } = await axiosInstance.get("/goal/fetchgoals");
        if (current === revision) set({ goals: data });
      } catch (error) {
        if (current === revision) set({ error: requestError(error, "Could not load goals") });
      } finally {
        if (current === revision) set({ isLoading: false });
      }
    },
    addGoal: (data) => save(() => axiosInstance.post("/goal/goals", data),
      (goals, goal) => [goal, ...goals], "Goal added"),
    updateGoal: (id, data) => save(() => axiosInstance.put(`/goal/updategoals/${id}`, data), replace, "Goal updated"),
    updateGoalProgress: (id, data) => save(() => axiosInstance.patch(`/goal/goals/${id}/progress`, data), replace, "Progress saved"),
    deleteGoal: (id) => save(() => axiosInstance.delete(`/goal/deletegoals/${id}`),
      (goals) => goals.filter((goal) => goal._id !== id), "Goal deleted"),
  };
});
export default useGoalsStore;
