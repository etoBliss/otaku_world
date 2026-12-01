import React, { useEffect, useMemo, useRef, useState } from 'react';
import { signOut } from 'firebase/auth';
import {
  AlertCircle, ArrowUpRight, BookOpen, Check, ChevronRight, Compass, Eye, EyeOff,
  Flame, Heart, House, Library, LoaderCircle, MessageCircle, Moon, Orbit, Plus,
  RotateCcw, Search, Send, Settings, SlidersHorizontal, Sparkles, Star, Tv,
  UserRound, Users, X,
} from 'lucide-react';
import { auth, createActivityPost, createComment, publishPublicProfile, subscribeActivity,
  subscribeComments, subscribePublicProfiles, subscribeReactions, subscribeTitles,
  toggleReaction, writeUserAppData } from './firebase.js';
import SceneIllustration from './SceneIllustration.jsx';
import './styles.css';

const pages = [['Dashboard', House], ['My Vault', Library], ['Discover', Compass], ['Vibe Mixer', SlidersHorizontal], ['Community', Users], ['Profile', UserRound]];
const dimensions = ['Dark', 'Slow-burn', 'Twists', 'Wholesome', 'Action'];
const defaultMoods = [44, 62, 70, 59, 48];
const tones = ['lavender', 'blue', 'mint', 'coral', 'yellow', 'pink', 'sage'];
const asArray = value => Array.isArray(value) ? value : [];
const moodScore = (a = defaultMoods, b = defaultMoods) => Math.round(100 - a.reduce((sum, n, i) => sum + Math.abs(n - (b[i] ?? 50)), 0) / a.length);

function Icon({ name = 'book', size = 20 }) {
  const glyphs = { wand: Sparkles, ghost: Orbit, book: BookOpen, coffee: BookOpen, flask: Sparkles, ball: Orbit, moon: Moon, drama: Sparkles, film: Tv, clapper: Tv, flower: Sparkles, fire: Flame, planet: Orbit, owl: Eye };
  const Glyph = glyphs[name] || BookOpen;
  return <Glyph size={size} strokeWidth={1.8} aria-hidden="true" />;
}
function EmptyState({ title, detail, action, onAction }) {
  return <div className="cloud-empty"><span><Orbit size={23} /></span><h3>{title}</h3><p>{detail}</p>{action && <button className="outline-button" onClick={onAction}>{action}</button>}</div>;
}
function formatProgress(item) {
  const unit = item.type === 'Anime' ? 'Episode' : item.type === 'Manga' ? 'Chapter' : 'Page';
  return `${unit} ${item.progress || 0} / ${item.total || '—'}`;
}

export default function App({ user, profileData }) {
  const [items, setItems] = useState(() => asArray(profileData?.items));
  const [moods, setMoods] = useState(() => profileData?.moods || defaultMoods);
  const [privateMode, setPrivate] = useState(() => profileData?.private ?? true);
  const [friends, setFriends] = useState(() => asArray(profileData?.friends));
  const [titles, setTitles] = useState([]), [people, setPeople] = useState([]), [posts, setPosts] = useState([]);
  const [page, setPage] = useState('Dashboard'), [filter, setFilter] = useState('All'), [queryText, setQueryText] = useState('');
  const [toast, setToast] = useState(''), [error, setError] = useState(''), [modal, setModal] = useState(false), [preset, setPreset] = useState('Your vibe');
  const [profileSync, setProfileSync] = useState('syncing');
  const lastCloud = useRef(''), timer = useRef(), profileSyncRequest = useRef(0);
  const name = user.displayName || user.email?.split('@')[0] || 'Otaku fan';
  const handleError = message => { setError(message); window.setTimeout(() => setError(''), 5000); };
  const notify = message => { setToast(message); window.setTimeout(() => setToast(''), 2400); };

  useEffect(() => {
    const legacyDemoState = Array.isArray(profileData?.posts);
    const data = {
      items: asArray(profileData?.items).filter(item => !(legacyDemoState && Number.isInteger(item.id) && item.id >= 1 && item.id <= 8)),
      moods: profileData?.moods || defaultMoods,
      private: legacyDemoState && profileData?.private === false ? true : profileData?.private ?? true,
      friends: asArray(profileData?.friends).filter(id => typeof id === 'string'),
    };
    lastCloud.current = JSON.stringify(data);
    setItems(data.items); setMoods(data.moods); setPrivate(data.private); setFriends(data.friends);
  }, [profileData, user.uid]);

  useEffect(() => {
    const data = { items, moods, private: privateMode, friends };
    const serialized = JSON.stringify(data);
    if (!serialized || serialized === lastCloud.current) return;
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => writeUserAppData(user.uid, data)
      .then(() => { lastCloud.current = serialized; })
      .catch(() => handleError('Could not save your vault to Firestore. Check your network and deployed rules.')), 450);
    return () => window.clearTimeout(timer.current);
  }, [items, moods, privateMode, friends, user.uid]);

  useEffect(() => subscribeTitles(setTitles, () => handleError('The Firestore title catalog could not be loaded.')),
    [user.uid]);
  useEffect(() => subscribePublicProfiles(setPeople, error => handleError(error?.code === 'permission-denied'
    ? 'Firebase rules are blocking public profile reads. Allow signed-in members to read profiles marked public in Firebase Console.'
    : 'Public profiles could not be loaded. Check your connection and Firebase setup.')),
    [user.uid]);
  useEffect(() => subscribeActivity(setPosts, error => handleError(error?.code === 'permission-denied'
    ? 'Firebase rules are blocking community activity reads. Allow signed-in members to read the activity feed in Firebase Console.'
    : 'Community activity could not be loaded. Check your connection and Firebase setup.')),
    [user.uid]);
  useEffect(() => {
    const requestId = ++profileSyncRequest.current;
    setProfileSync('syncing');
    publishPublicProfile(user.uid, {
      uid: user.uid, displayName: name, photoURL: user.photoURL || '', visibility: privateMode ? 'private' : 'public',
      moods, currentTitles: privateMode ? [] : items.filter(item => item.public).slice(0, 10).map(({ title, type }) => ({ title, type })),
    }).then(() => {
      if (profileSyncRequest.current === requestId) setProfileSync('synced');
    }).catch(error => {
      if (profileSyncRequest.current !== requestId) return;
      setProfileSync('error');
      handleError(error?.code === 'permission-denied'
        ? 'Firebase rules are blocking profile publishing. Allow each owner to write their own validated profile in Firebase Console.'
        : 'Your profile visibility could not be synced. Check your connection and Firebase setup.');
    });
  }, [user.uid, name, user.photoURL, privateMode, moods, items]);

  const matches = useMemo(() => titles.filter(item => item.title && item.type && Array.isArray(item.vibe) && item.vibe.length === 5)
    .map(item => ({ ...item, score: moodScore(moods, item.vibe) }))
    .sort((a, b) => b.score - a.score), [titles, moods]);
  const visibleItems = items.filter(item => (filter === 'All' || item.type === filter) && item.title?.toLowerCase().includes(queryText.toLowerCase()));
  const activeAnime = items.filter(item => item.type === 'Anime' && item.progress < item.total);
  const activeManga = items.filter(item => item.type === 'Manga' && item.progress < item.total);

  function updateItem(item, patch) { setItems(current => current.map(row => row.id === item.id ? { ...row, ...patch } : row)); }
  function updateProgress(item) {
    const progress = Math.min(Number(item.total) || Infinity, (Number(item.progress) || 0) + 1);
    updateItem(item, { progress }); notify(progress >= item.total ? 'Completed and saved to your vault.' : 'Progress saved to your vault.');
  }
  function addToVault(item) {
    if (items.some(row => row.title.toLowerCase() === item.title.toLowerCase())) return notify('This title is already in your vault.');
    const type = item.type;
    setItems(current => [{ id: crypto.randomUUID(), title: item.title, type, progress: 0, total: Number(item.total) || 0,
      imageUrl: item.imageUrl || '', icon: item.icon || 'book', tone: item.tone || 'lavender', status: type === 'Anime' ? 'Plan to watch' : 'Plan to read', source: item.source || '' }, ...current]);
    notify('Saved to your vault.');
  }
  function addItem(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget), title = String(form.get('title') || '').trim(), type = String(form.get('type'));
    if (!title) return;
    const total = Number(form.get('total')) || 0;
    setItems(current => [{ id: crypto.randomUUID(), title, type, progress: 0, total,
      icon: 'book', tone: tones[current.length % tones.length], status: type === 'Anime' ? 'Plan to watch' : 'Plan to read' }, ...current]);
    setModal(false); notify('Title added to your Firestore vault.');
  }
  function follow(uid) {
    const isFollowing = friends.includes(uid);
    setFriends(current => isFollowing ? current.filter(id => id !== uid) : [...current, uid]);
  }
  async function addPost(event) {
    event.preventDefault();
    if (privateMode) return handleError('Make your profile public before sharing a community post.');
    const form = new FormData(event.currentTarget), title = String(form.get('title') || '').trim();
    if (!title) return;
    try {
      await createActivityPost(user.uid, { displayName: name, photoURL: user.photoURL || '', title,
        type: String(form.get('type')), note: String(form.get('note') || '').trim().slice(0, 240) });
      event.currentTarget.reset(); notify('Your post is live in the community feed.');
    } catch { handleError('Post could not be shared. Check your public profile and Firestore rules.'); }
  }

  return <div className="app">
    <header className="topbar">
      <button className="brand" onClick={() => setPage('Dashboard')}><span className="brand-icon"><Orbit size={22} /></span><span>OTAKU<span className="brand-light">WORLD</span><small>YOUR STORIES, IN ONE PLACE</small></span></button>
      <nav className="topnav">{pages.slice(0, 5).map(([label, Glyph]) => <button key={label} className={page === label ? 'active' : ''} onClick={() => setPage(label)}><Glyph size={17} /><span>{label}</span></button>)}</nav>
      <label className="search"><Search size={16} /><input value={queryText} onChange={event => setQueryText(event.target.value)} onKeyDown={event => { if (event.key === 'Enter') setPage('My Vault'); }} placeholder="Search your vault…" /></label>
      <button className="profile-chip" onClick={() => setPage('Profile')}><span className="avatar"><UserRound size={18} /></span><span>{name}</span></button>
    </header>
    <main className="main"><div className="screen-transition" key={page}>
      <div className="pagebar"><div><small>YOUR COLLECTION</small><ChevronRight size={14} /><b>{page}</b></div>{['Dashboard', 'My Vault'].includes(page) && <button className="add-button" onClick={() => setModal(true)}><Plus size={16} /> Add title</button>}</div>

      {page === 'Dashboard' && <>
        <section className="welcome"><div><div className="eyebrow"><Sparkles size={14} /> YOUR WATCH & READ DASHBOARD</div><h1>Welcome to your <span>story world.</span></h1><p>Your cloud-synced library, all in one place.</p></div><div className="welcome-art"><SceneIllustration kind="wand" /></div></section>
        <div className="statbar"><div><Tv /><strong>{items.filter(x => x.type === 'Anime').length}</strong><span>Anime tracked</span></div><div><BookOpen /><strong>{items.filter(x => x.type === 'Manga').length}</strong><span>Manga tracked</span></div><div><Star /><strong>{items.filter(x => x.progress >= x.total && x.total > 0).length}</strong><span>Completed</span></div><div><Users /><strong>{friends.length}</strong><span>Following</span></div></div>
        <div className="section-title"><div><small>IN PROGRESS</small><h2>Your current stories</h2></div><button onClick={() => setPage('My Vault')}>Open full vault <ArrowUpRight size={15} /></button></div>
        <div className="active-columns">{[['Anime watchlist', Tv, activeAnime], ['Manga reading list', BookOpen, activeManga]].map(([label, Glyph, list]) => <section className="list-panel" key={label}><div className="list-heading"><div><Glyph size={18} /><h3>{label}</h3></div><span>{list.length} titles</span></div>{list.length ? list.slice(0, 4).map(item => <ProgressRow key={item.id} item={item} onProgress={() => updateProgress(item)} />) : <p className="empty-inline">No active titles yet. Add one to your vault to get started.</p>}<button className="view-all" onClick={() => setPage('My Vault')}>View your vault <ChevronRight size={15} /></button></section>)}</div>
        <div className="section-title binge-title"><div><small>FROM YOUR COLLECTION</small><h2>Up next</h2></div><button onClick={() => setPage('My Vault')}>See all <ArrowUpRight size={15} /></button></div>
        <div className="binge-row">{items.filter(item => !item.progress).slice(0, 4).map(item => <button key={item.id} className={'binge-card ' + (item.tone || 'lavender')} onClick={() => updateProgress(item)}><Icon name={item.icon} size={26} /><span>{item.title}</span><small>{item.status}</small></button>)}{!items.some(item => !item.progress) && <p className="empty-inline">Your planned titles will appear here.</p>}</div>
      </>}

      {page === 'My Vault' && <><section className="page-intro"><div className="intro-icon"><Library size={24} /></div><div><small>YOUR PRIVATE FIRESTORE LIBRARY</small><h1>MangaVault & watchlist</h1><p>Your collection belongs to your account. Track anime, manga, and books.</p></div></section>
        <div className="vault-stats"><span><b>{items.length}</b> total stories</span><span><b>{items.filter(x => x.progress > 0).length}</b> in progress</span><span><b>{items.filter(x => x.total > 0 && x.progress >= x.total).length}</b> completed</span></div>
        <div className="filter-row">{['All', 'Anime', 'Manga', 'Book'].map(type => <button key={type} className={filter === type ? 'chosen' : ''} onClick={() => setFilter(type)}>{type === 'Book' ? 'Books' : type === 'All' ? 'Everything' : type}</button>)}<span>{visibleItems.length} titles</span></div>
        {visibleItems.length ? <div className="vault-grid">{visibleItems.map(item => <VaultCard key={item.id} item={item} onProgress={() => updateProgress(item)} onShare={() => updateItem(item, { public: !item.public })} onRemove={() => setItems(current => current.filter(row => row.id !== item.id))} />)}</div> : <EmptyState title={items.length ? 'No titles in this filter' : 'Your vault is ready'} detail={items.length ? 'Choose another format or add a title.' : 'Add the anime, manga, or books you want to track. Your list will sync to Firestore.'} action="Add a title" onAction={() => setModal(true)} />}
      </>}

      {(page === 'Discover' || page === 'Vibe Mixer') && <><section className="page-intro"><div className="intro-icon"><Compass size={24} /></div><div><small>LIVE FIRESTORE TITLE CATALOG</small><h1>{page === 'Vibe Mixer' ? 'Set the feeling. Find the story.' : 'Stories picked for your vibe.'}</h1><p>Recommendations use the mood scores in the cloud catalog you maintain.</p></div></section>
        <section className="mixer-layout"><div className="mixer-controls"><div className="list-heading"><div><SlidersHorizontal size={18} /><h3>Vibe-DNA mood mixer</h3></div><button onClick={() => { setMoods(defaultMoods); setPreset('Your vibe'); }}><RotateCcw size={14} /> Reset</button></div><p className="helper">Adjust your mood profile. It syncs to your account and reshapes recommendations.</p>{dimensions.map((dimension, index) => <label className="mood-row" key={dimension}><span>{[Moon, RotateCcw, Orbit, Heart, Flame].map((Glyph, idx) => index === idx ? <Glyph key={dimension} size={15} /> : null)}</span><b>{dimension}</b><input type="range" min="0" max="100" value={moods[index] ?? 50} onChange={event => { setMoods(current => current.map((value, i) => i === index ? Number(event.target.value) : value)); setPreset('Custom mix'); }} /><i>{moods[index] ?? 50}</i></label>)}
          <div className="preset-row"><small>QUICK MIX</small>{[['Cozy day', [15, 55, 30, 95, 10]], ['Plot twists', [55, 45, 98, 25, 55]], ['Full send', [72, 15, 95, 33, 95]]].map(([label, values]) => <button key={label} className={preset === label ? 'active' : ''} onClick={() => { setMoods(values); setPreset(label); }}>{label}</button>)}</div>
        </div><div className="mixer-chart"><div className="chart-title"><small>YOUR VIBE PROFILE</small><span>{preset}</span></div><Radar values={moods} /><div className="chart-caption"><Sparkles size={15} /> Your mood, mapped to a story.</div></div></section>
        <div className="section-title match-title"><div><small>VIBE-MATCHED TITLES</small><h2>Your next favorites</h2></div><span><Sparkles size={14} /> Scores update as you mix</span></div>
        {matches.length ? <div className="matches-grid">{matches.slice(0, 12).map(item => <MatchCard key={item.id} item={item} saved={items.some(row => row.title.toLowerCase() === item.title.toLowerCase())} onSave={() => addToVault(item)} />)}</div> : <EmptyState title="The title catalog is empty" detail="Add real titles to the Firestore titles collection. Each title needs a five-number vibe array to appear in these recommendations." />}
      </>}

      {page === 'Community' && <><section className="page-intro"><div className="intro-icon"><Users size={24} /></div><div><small>OTAKU CONNECT · LIVE PROFILES</small><h1>Find your people.</h1><p>Discover signed-in members who chose to make their taste profile public.</p></div></section><div className="community-layout"><section>
        <div className="section-title compact"><div><small>PUBLIC PROFILES</small><h2>Vibe twins</h2></div><span className="sort-label">SORTED BY TASTE MATCH</span></div>
        {people.filter(person => person.uid !== user.uid).length ? <div className="people-grid">{people.filter(person => person.uid !== user.uid).map(person => <PersonCard key={person.uid} person={{ ...person, match: moodScore(moods, person.moods), now: asArray(person.currentTitles).map(row => row.title).join(', ') }} follows={friends.includes(person.uid)} toggle={() => follow(person.uid)} />)}</div> : <EmptyState title="No public profiles yet" detail="When other members opt into a public profile, they will appear here. Your profile is private by default." />}
        <div className="section-title"><div><small>PUBLIC COMMUNITY POSTS</small><h2>Community feed</h2></div></div>
        <form className="post-form" onSubmit={addPost}><span className="user-icon"><UserRound size={18} /></span><input name="title" placeholder="Title you’re watching or reading" required maxLength="120" /><select name="type" aria-label="Media type"><option>Anime</option><option>Manga</option><option>Book</option></select><input name="note" placeholder="Add a short note" maxLength="240" /><button type="submit"><Send size={15} /> Share</button></form>
        {privateMode && <p className="privacy-hint"><EyeOff size={14} /> Your profile is private. Make it public in Profile settings to share posts.</p>}
        {posts.length ? <div className="feed-list">{posts.map(post => <FeedPost key={post.id} post={post} uid={user.uid} name={name} onError={handleError} />)}</div> : <EmptyState title="No community posts yet" detail="Public members’ posts will appear here as they are shared." />}
      </section><aside className="friends-panel"><div className="list-heading"><div><Users size={18} /><h3>Following</h3></div><span>{friends.length} profiles</span></div><div className="suggestions"><small>YOUR FOLLOWED PROFILES</small>{people.filter(person => friends.includes(person.uid)).map(person => <div className="suggestion" key={person.uid}><span className="avatar"><UserRound size={17} /></span><span><b>{person.displayName}</b><small>{moodScore(moods, person.moods)}% taste match</small></span><button onClick={() => follow(person.uid)} aria-label={'Unfollow ' + person.displayName}><X size={15} /></button></div>)}{!friends.some(id => people.some(person => person.uid === id)) && <p className="empty-inline">Follow a public profile to keep it in your list.</p>}</div></aside></div></>}

      {page === 'Profile' && <><section className="page-intro"><div className="intro-icon"><UserRound size={24} /></div><div><small>YOUR PROFILE & PRIVACY</small><h1>Your lists, your call.</h1><p>Your vault and settings are saved to your private Firebase account.</p></div></section><div className="profile-layout"><section className="profile-card"><div className="profile-banner"><Orbit size={40} /><Sparkles size={18} /><Moon size={18} /></div><div className="profile-avatar"><UserRound size={28} /></div><h2>{name}</h2><p>{user.email}</p><div className="profile-counts"><span><b>{items.length}</b> stories</span><span><b>{friends.length}</b> following</span><span><b>{items.filter(x => x.total > 0 && x.progress >= x.total).length}</b> finished</span></div></section><section className="settings-card"><div className="list-heading"><div><Settings size={18} /><h3>Privacy settings</h3></div></div><div className="setting-row"><span className="setting-icon">{privateMode ? <EyeOff size={18} /> : <Eye size={18} />}</span><span><b>Private profile</b><small>{privateMode ? 'Your profile and shared titles stay hidden from other members.' : 'Your name and vibe are public; only titles you share from the vault are shown.'}</small></span><button className={'toggle ' + (privateMode ? 'on' : '')} onClick={() => setPrivate(value => !value)} aria-label="Toggle private profile" /></div><p className={'profile-sync-status ' + profileSync} role="status">{profileSync === 'syncing' ? <><LoaderCircle className="spin" size={14} /> Syncing profile visibility…</> : profileSync === 'error' ? <><AlertCircle size={14} /> Profile visibility sync failed</> : privateMode ? <><EyeOff size={14} /> Private profile synced</> : <><Check size={14} /> Public profile synced for signed-in members</>}</p><div className="setting-row"><span className="setting-icon"><Library size={18} /></span><span><b>Your vault</b><small>{items.length} titles saved in your private Firestore account. Share titles individually from the vault.</small></span><button className="outline-button" onClick={() => setPage('My Vault')}>Open vault <ArrowUpRight size={14} /></button></div><div className="setting-row"><span className="setting-icon"><UserRound size={18} /></span><span><b>Signed in as</b><small>{user.email}</small></span><button className="outline-button" onClick={() => signOut(auth)}>Sign out</button></div><p className="privacy-note"><Eye size={15} /> Your vault is not publicly readable. Profile sharing is controlled here.</p></section></div></>}
    </div></main>
    <footer className="footer"><span>OTAKU WORLD</span><span>Track your stories · Find your next favorite · Meet your people</span></footer>
    <nav className="mobile-nav">{pages.slice(0, 5).map(([label, Glyph]) => <button key={label} className={page === label ? 'active' : ''} onClick={() => setPage(label)}><Glyph size={19} /><small>{label === 'Dashboard' ? 'Home' : label === 'My Vault' ? 'Vault' : label === 'Vibe Mixer' ? 'Vibes' : label}</small></button>)}</nav>
    {modal && <div className="modal-backdrop" onClick={() => setModal(false)}><form className="modal" onSubmit={addItem} onClick={event => event.stopPropagation()}><button type="button" className="modal-close" onClick={() => setModal(false)}><X size={18} /></button><small>ADD TO YOUR COLLECTION</small><h2>What are you watching or reading?</h2><label>Title<input name="title" placeholder="Enter a title" required maxLength="120" /></label><label>Format<select name="type"><option>Anime</option><option>Manga</option><option>Book</option></select></label><label>Total episodes, chapters, or pages (optional)<input name="total" type="number" min="1" /></label><button className="add-button"><Plus size={16} /> Add to vault</button></form></div>}
    {error && <div className="toast error-toast"><AlertCircle size={16} />{error}</div>}{toast && <div className="toast"><Check size={16} />{toast}</div>}
  </div>;
}

function ProgressRow({ item, onProgress }) {
  const pct = item.total > 0 ? Math.min(100, Math.round(item.progress / item.total * 100)) : 0;
  return <div className="progress-row"><div className={'row-cover ' + (item.tone || 'lavender') + (item.imageUrl ? ' has-cover' : '')}><SceneIllustration kind={item.icon || 'book'} /><Icon name={item.icon} size={25} />{item.imageUrl && <img className="title-cover-image" src={item.imageUrl} alt={`${item.title} cover`} loading="lazy" referrerPolicy="no-referrer" />}</div><div className="row-detail"><b>{item.title}</b><small>{formatProgress(item)}</small><div className="progress-track"><i style={{ width: pct + '%' }} /></div></div><button className="check-button" onClick={onProgress} aria-label={'Log progress for ' + item.title}><Check size={16} /></button></div>;
}
function VaultCard({ item, onProgress, onShare, onRemove }) {
  const pct = item.total > 0 ? Math.min(100, Math.round(item.progress / item.total * 100)) : 0;
  return <article className="vault-card"><div className={'vault-cover ' + (item.tone || 'lavender') + (item.imageUrl ? ' has-cover' : '')}><SceneIllustration kind={item.icon || 'book'} /><Icon name={item.icon} size={36} />{item.imageUrl && <img className="title-cover-image" src={item.imageUrl} alt={`${item.title} cover`} loading="lazy" referrerPolicy="no-referrer" />}<span>{item.type}</span></div><div className="vault-card-body"><small>{item.type} · {item.status}</small><h3>{item.title}</h3><p>{formatProgress(item)}</p><div className="progress-track"><i style={{ width: pct + '%' }} /></div><button onClick={onProgress}><Check size={14} /> Log {item.type === 'Anime' ? 'episode' : 'progress'}</button><button className="share-title" onClick={onShare}>{item.public ? <><Eye size={14} /> Shared on profile</> : <><EyeOff size={14} /> Share on profile</>}</button><button className="vault-remove" onClick={onRemove}>Remove</button></div></article>;
}
function MatchCard({ item, saved, onSave }) {
  const externalUrl = item.externalUrl;
  return <article className="match-card"><div className={'match-art ' + (item.tone || 'lavender') + (item.imageUrl ? ' has-cover' : '')}><SceneIllustration kind={item.icon || 'book'} /><div className="match-art-icon"><Icon name={item.icon} size={36} /></div>{item.imageUrl && <img className="match-cover-image" src={item.imageUrl} alt={`${item.title} cover`} loading="lazy" referrerPolicy="no-referrer" /> }<span className="match-score"><Sparkles size={13} />{item.score}%<small>MATCH</small></span><small className="art-type">{item.type}</small></div><div className="match-info"><span className="source">{item.author ? `Book · ${item.author}` : item.source || item.type}</span><h3>{item.title}</h3><p>{item.tags || ''}</p><div className="match-actions"><button className={saved ? 'saved-button' : 'save-button'} onClick={onSave}>{saved ? <><Check size={14} /> In vault</> : <><Plus size={14} /> Save</>}</button>{externalUrl && <a className="external-button" href={externalUrl} target="_blank" rel="noreferrer">View title <ArrowUpRight size={13} /></a>}</div></div></article>;
}
function PersonCard({ person, follows, toggle }) {
  const sharedTitles = asArray(person.currentTitles).map(row => row.title).filter(Boolean);
  return <article className="person-card"><div className="person-top"><div className="person-avatar"><UserRound size={25} /></div><div className="taste-match"><b>{person.match}%</b><small>TASTE MATCH</small></div></div><h3>{person.displayName || 'Otaku member'}</h3><small className="handle">PUBLIC PROFILE</small><div className="person-now"><small>PUBLICLY SHARED TITLES</small><b>{sharedTitles.length ? sharedTitles.slice(0, 3).join(' · ') : 'No titles shared yet'}</b></div><div className="person-actions"><button className={follows ? 'following' : 'follow-button'} onClick={toggle}>{follows ? <><Check size={14} /> Following</> : <><Plus size={14} /> Follow</>}</button></div></article>;
}
function FeedPost({ post, uid, name, onError }) {
  const [reaction, setReaction] = useState({ count: 0, liked: false }), [comments, setComments] = useState([]), [showComments, setShowComments] = useState(false);
  useEffect(() => subscribeReactions(post.id, uid, setReaction, onError), [post.id, uid]);
  useEffect(() => subscribeComments(post.id, setComments, onError), [post.id]);
  async function react() { try { await toggleReaction(post.id, uid, reaction.liked); } catch { onError('Could not save your reaction.'); } }
  async function comment(event) {
    event.preventDefault(); const input = new FormData(event.currentTarget).get('comment');
    if (!input) return;
    try { await createComment(post.id, { uid, displayName: name, text: String(input).trim().slice(0, 240) }); event.currentTarget.reset(); }
    catch { onError('Could not save your comment.'); }
  }
  const date = post.createdAt?.toDate?.().toLocaleDateString() || 'Just now';
  return <article className="feed-post"><div className="feed-author"><span className="person-avatar small-avatar"><UserRound size={17} /></span><span><b>{post.displayName || 'Otaku member'}</b><small>{date}</small></span></div><p className="feed-copy">shared <b>{post.title}</b></p><div className="feed-media"><div className="media-icon"><BookOpen size={24} /></div><span><b>{post.title}</b><small>{post.type}</small></span></div>{post.note && <p className="feed-note">{post.note}</p>}<div className="feed-actions"><button onClick={react}><Heart size={16} fill={reaction.liked ? 'currentColor' : 'none'} />{reaction.count} <span>like</span></button><button onClick={() => setShowComments(open => !open)}><MessageCircle size={16} />Comment</button><span>VIBE FEED</span></div>{showComments && <div className="comments-panel">{comments.map(comment => <p key={comment.id}><b>{comment.displayName || 'Member'}</b> {comment.text}</p>)}<form onSubmit={comment}><input name="comment" placeholder="Write a comment…" maxLength="240" required /><button aria-label="Send comment"><Send size={15} /></button></form></div>}</article>;
}
function Radar({ values = defaultMoods }) {
  const cx = 120, cy = 108, r = 77, point = (i, scale) => [cx + Math.cos((-90 + i * 72) * Math.PI / 180) * r * scale, cy + Math.sin((-90 + i * 72) * Math.PI / 180) * r * scale];
  const polygon = scale => values.map((_, i) => point(i, scale).join(',')).join(' ');
  return <svg className="radar-chart" viewBox="0 0 240 220" role="img" aria-label="Your five-part vibe profile">{[.25, .5, .75, 1].map(scale => <polygon key={scale} points={polygon(scale)} fill="none" stroke="#e9e4ef" />)}{values.map((_, i) => <line key={i} x1={cx} y1={cy} x2={point(i, 1)[0]} y2={point(i, 1)[1]} stroke="#e9e4ef" />)}<polygon points={values.map((value, i) => point(i, value / 100 * .95).join(',')).join(' ')} fill="#df293126" stroke="#d7252e" strokeWidth="2.5" /></svg>;
}

