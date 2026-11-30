import { useEffect, useState } from "react";
import { ArrowUp, Bookmark, Heart, MessageSquare, MessagesSquare, Plus } from "lucide-react";
import { Button, Feedback, TextField } from "../public-site/Primitives.jsx";
import { Badge, ConfirmDialog, Dialog, EmptyState, LoadingState, Page, PageHeading, Panel, SelectField, TextArea } from "../workspace/WorkspaceUi.jsx";
import useCommunityStore from "../store/useCommunityStore.js";
import { axiosInstance, requestError } from "../lib/axios.js";
import { usePreparationStore } from "../store/usePreparationStore.js";
import { useAuthStore } from "../store/useAuthStore.js";
import Avatar from "../components/Avatar.jsx";

const categories = ["General", "Career", "Education", "Technology", "Other"];
const empty = { title: "", content: "", category: "General" };
const author = (user) => user?.fullName || "Community member";
const memberId = (user) => user?._id ?? user;
const date = (value) => value && new Date(value).toLocaleDateString();

export default function CommunityPage() {
  const viewer = useAuthStore((state) => state.authUser);
  const userId = viewer?._id;
  const currentAuthor = (person) => person && memberId(person) === userId ? viewer : person;
  const { posts, loading, saving, error, fetchPosts, createPost, updatePost, deletePost, toggleLike, addComment } = useCommunityStore();
  const [category, setCategory] = useState("");
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState("newest");
  const [savedOnly, setSavedOnly] = useState(false);
  const { bookmarks: saved, loadBookmarks, setBookmark } = usePreparationStore();
  const bookmarks = saved.data || [];
  const [bookmarkPending, setBookmarkPending] = useState(null);
  const [bookmarkError, setBookmarkError] = useState("");
  const [editor, setEditor] = useState(null);
  const [drafts, setDrafts] = useState({});
  const [deleting, setDeleting] = useState(null);
  const [expanded, setExpanded] = useState({});
  const [comments, setComments] = useState({});
  const [notice, setNotice] = useState("");
  const [action, setAction] = useState(null);

  useEffect(() => { void fetchPosts(); void loadBookmarks(true); }, [fetchPosts, loadBookmarks]);
  useEffect(() => {
    const refresh = () => { void fetchPosts(); };
    window.addEventListener("focus", refresh);
    return () => window.removeEventListener("focus", refresh);
  }, [fetchPosts]);
  async function saveBookmark(id, bookmarked) {
    if (bookmarkPending || saved.pending || !saved.data) return;
    setBookmarkPending(id); setBookmarkError("");
    try {
      await axiosInstance({ method: bookmarked ? "delete" : "put", url: `/bookmarks/${id}` });
      if (useAuthStore.getState().authUser?._id === userId) setBookmark(id, !bookmarked);
    } catch (error) { setBookmarkError(requestError(error, "Could not change the bookmark")); }
    finally { setBookmarkPending(null); }
  }
  const query = search.trim().toLowerCase();
  const today = new Date().toDateString();
  const stats = [["Discussions", posts.length], ["Posted today", posts.filter((post) => new Date(post.createdAt).toDateString() === today).length], ["Likes", posts.reduce((sum, post) => sum + post.likes.length, 0)], ["Comments", posts.reduce((sum, post) => sum + post.comments.length, 0)]];
  const visible = posts.filter((post) =>
    (!category || post.category === category) &&
    (!savedOnly || bookmarks.includes(post._id)) &&
    (!query || [post.title, post.content, post.category, author(post.userId)].some((value) => value.toLowerCase().includes(query))));
  const score = (post) => 2 * post.likes.length + 3 * post.comments.length;
  visible.sort((a, b) => {
    if (sort === "popular") return b.likes.length - a.likes.length;
    if (sort === "activity") return score(b) - score(a);
    return b.createdAt.localeCompare(a.createdAt);
  });
  const draft = drafts[editor?.key] || empty;
  const patch = (field, value) => setDrafts((current) => ({ ...current, [editor.key]: { ...draft, [field]: value } }));

  function open(post) {
    const key = post?._id || "new";
    if (post) setDrafts((current) => ({ ...current, [key]: current[key] || { title: post.title, content: post.content, category: post.category } }));
    setAction(null);
    setNotice("");
    setEditor({ id: post?._id, key });
  }

  async function submit(event) {
    event.preventDefault();
    setAction("editor");
    const payload = { ...draft, title: draft.title.trim(), content: draft.content.trim() };
    const result = editor.id ? await updatePost(editor.id, payload) : await createPost(payload);
    if (!result) return;
    setDrafts((current) => {
      const next = { ...current };
      delete next[editor.key];
      return next;
    });
    setNotice(editor.id ? "Discussion updated." : "Discussion published.");
    setEditor(null);
  }

  return <Page className="pp-community-page">
    <PageHeading className="pp-feature-heading pp-tone-violet" icon={MessagesSquare} label="Peer learning" title="Community"
      actions={<Button onClick={() => open()} disabled={loading || saving}><Plus size={18} aria-hidden="true" /> New discussion</Button>}>
      Compare preparation strategies, ask a question and share what you learned.
    </PageHeading>
    {!editor && !deleting && error && !action?.startsWith("comment:") && <div className="pp-toolbar">
      <Feedback>{error}</Feedback><Button variant="secondary" onClick={() => { setAction(null); fetchPosts(); }} disabled={saving}>Reload discussions</Button>
    </div>}
    <Feedback tone="success">{notice}</Feedback>
    {(saved.error || bookmarkError) && <div className="pp-row"><Feedback>{saved.error || bookmarkError}</Feedback><Button variant="secondary" onClick={() => { setBookmarkError(""); void loadBookmarks(true); }}>Reload bookmarks</Button></div>}
    {!loading && (!error || posts.length > 0) && <dl className="pp-work-metrics" aria-label="Community activity">{stats.map(([label, value]) => <div className="pp-metric" key={label}><dt>{label}</dt><dd><strong>{value}</strong></dd></div>)}</dl>}
    <div className="pp-work-grid pp-community-layout">
      <Panel title="Browse discussions" className="pp-community-filters">
        <div className="pp-sample-choices" role="group" aria-label="Discussion categories">
          {["", ...categories].map((name) => <button key={name} type="button" aria-pressed={!savedOnly && category === name}
            onClick={() => { setSavedOnly(false); setCategory(name); }}>
            {name || "All discussions"} <span>{name ? posts.filter((post) => post.category === name).length : posts.length}</span>
          </button>)}
          <button type="button" aria-pressed={savedOnly} onClick={() => { setCategory(""); setSavedOnly(!savedOnly); }}>
            Bookmarks <span>{bookmarks.length}</span>
          </button>
        </div>
        <p className="pp-hint pp-bookmark-hint">Bookmarks are saved to your account.</p>
      </Panel>
      <div className="pp-stack pp-community-feed">
        <Panel className="pp-toolbar pp-feed-filter">
          <TextField id="discussion-search" label="Search discussions" type="search" value={search} onChange={(event) => setSearch(event.target.value)} />
          <SelectField label="Sort by" value={sort} onChange={(event) => setSort(event.target.value)}>
            <option value="newest">Newest</option><option value="popular">Most liked</option><option value="activity">Most engagement</option>
          </SelectField>
        </Panel>
        {(loading && !posts.length) || (savedOnly && (saved.pending || (!saved.data && !saved.error))) ? <LoadingState>Loading discussions…</LoadingState> : visible.length ? visible.map((post) => {
          const { _id: id } = post;
          const liked = post.likes.some((like) => memberId(like) === userId);
          const bookmarked = bookmarks.includes(id);
          const isOwner = memberId(post.userId) === userId;
          return <article className="pp-work-panel pp-feed-card" data-topic={post.category} key={id}>
            <header className="pp-feed-header">
              <Avatar person={currentAuthor(post.userId) || undefined} />
              <div><strong>{author(post.userId)}</strong><small><time dateTime={post.createdAt}>{date(post.createdAt)}</time></small></div>
              <Badge tone="accent">{post.category}</Badge>
            </header>
            <h3>{post.title}</h3><p>{post.content}</p>
            <div className="pp-card-actions">
              <Button variant="quiet" aria-pressed={liked} disabled={saving} onClick={() => { setAction("like"); setNotice(""); toggleLike(id); }}>
                <Heart size={17} aria-hidden="true" /> {liked ? "Unlike" : "Like"} · {post.likes.length}
              </Button>
              <Button variant="quiet" aria-expanded={Boolean(expanded[id])} aria-controls={`comments-${id}`}
                onClick={() => setExpanded({ ...expanded, [id]: !expanded[id] })}>
                <MessageSquare size={17} aria-hidden="true" /> Comments · {post.comments.length}
              </Button>
              <Button variant="quiet" aria-pressed={bookmarked} disabled={Boolean(bookmarkPending) || saved.pending || !saved.data} onClick={() => saveBookmark(id, bookmarked)}>
                <Bookmark size={17} aria-hidden="true" /> {bookmarkPending === id ? "Saving bookmark…" : bookmarked ? "Bookmarked" : "Bookmark"}
              </Button>
              {isOwner && <><Button variant="quiet" disabled={saving} onClick={() => open(post)}>Edit post</Button>
                <Button variant="quiet" disabled={saving} onClick={() => { setNotice(""); setAction(null); setDeleting(post); }}>Delete post</Button></>}
            </div>
            <div className="pp-discussion-thread" id={`comments-${id}`} hidden={!expanded[id]}>
              {expanded[id] && <div className="pp-stack">
                {post.comments.length > 0 && <ul aria-label="Comments">{post.comments.map((comment) => <li className="pp-comment" key={comment._id}>
                  <div className="pp-row"><Avatar person={currentAuthor(comment.userId) || undefined} size="small" />
                    <div><strong>{author(comment.userId)}</strong><small>{date(comment.createdAt)}</small></div></div>
                  <p>{comment.content}</p>
                </li>)}</ul>}
                <form className="pp-comment-form" onSubmit={async (event) => {
                  event.preventDefault();
                  const content = comments[id]?.trim();
                  if (!content) return;
                  setNotice("");
                  setAction(`comment:${id}`);
                  if (await addComment(id, content)) {
                    setComments((current) => ({ ...current, [id]: "" }));
                    setNotice("Comment posted.");
                  }
                }}>
                  <TextArea label="Add a comment" id={`comment-${id}`} rows={2} maxLength={1000} required value={comments[id] || ""}
                    disabled={saving} onChange={(event) => setComments({ ...comments, [id]: event.target.value })} />
                  <Feedback>{action === `comment:${id}` && error}</Feedback>
                  <Button variant="secondary" type="submit" disabled={saving || !comments[id]?.trim()}>Post comment</Button>
                </form>
              </div>}
            </div>
          </article>;
        }) : (!error || posts.length > 0) && <EmptyState icon={MessageSquare} title={savedOnly ? "No matching saved discussions" : posts.length ? "No matching discussions" : "Start the first discussion"}
          action={savedOnly ? <Button variant="secondary" onClick={() => { setSavedOnly(false); setSearch(""); }}>Back to discussions</Button> : posts.length ? <Button variant="secondary" onClick={() => { setSearch(""); setCategory(""); setSavedOnly(false); }}>Clear filters</Button> :
            <Button onClick={() => open()}>New discussion</Button>}>{savedOnly ? "Bookmark a discussion to find it here again." : posts.length ? "Try another search or category." : "Ask a question or share a preparation tip with the community."}</EmptyState>}
      </div>
    </div>
    {visible.length > 0 && <Button className="pp-feed-top" variant="quiet" onClick={() => { document.getElementById("main-content")?.focus({ preventScroll: true }); window.scrollTo({ top: 0 }); }}><ArrowUp size={16} aria-hidden="true" /> Back to top</Button>}
    <Dialog open={Boolean(editor)} title={editor?.id ? "Edit discussion" : "New discussion"} icon={MessageSquare} className="pp-discussion-dialog" initialFocus="#discussion-title" onDismiss={() => setEditor(null)} busy={saving}>
      <form onSubmit={submit} className="pp-stack">
        <TextField id="discussion-title" label="Title" minLength={3} maxLength={200} required value={draft.title} disabled={saving}
          onChange={(event) => patch("title", event.target.value)} />
        <SelectField label="Category" value={draft.category} disabled={saving} onChange={(event) => patch("category", event.target.value)}>
          {categories.map((name) => <option key={name}>{name}</option>)}
        </SelectField>
        <TextArea label="Discussion" id="discussion-content" minLength={10} maxLength={5000} rows={5} required value={draft.content} disabled={saving}
          onChange={(event) => patch("content", event.target.value)} />
        <Feedback>{action === "editor" && error}</Feedback>
        <div className="pp-dialog-actions"><Button variant="secondary" onClick={() => setEditor(null)} disabled={saving}>Cancel</Button>
          <Button type="submit" disabled={saving}>{saving ? "Saving…" : editor?.id ? "Save changes" : "Publish discussion"}</Button></div>
      </form>
    </Dialog>
    <ConfirmDialog open={Boolean(deleting)} title="Delete discussion?" label="Delete discussion" onDismiss={() => setDeleting(null)} busy={saving}
      onConfirm={async () => {
        setAction("delete");
        if (await deletePost(deleting._id)) {
          setDeleting(null);
          setBookmark(deleting._id, false);
          setNotice("Discussion deleted.");
        }
      }}>
      This removes “{deleting?.title}” and its comments. <Feedback>{action === "delete" && error}</Feedback>
    </ConfirmDialog>
  </Page>;
}
