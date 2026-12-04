import { createContext, useContext, useEffect, useState } from 'react';
import { Link, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { api, clearToken, saveToken } from './api';

const AuthContext = createContext(null);

function useAuth() {
    return useContext(AuthContext);
}

function AuthProvider({ children }) {
    const [token, setToken] = useState(() => localStorage.getItem('blog_sanctum_token'));
    const [user, setUser] = useState(null);
    const [checkingSession, setCheckingSession] = useState(Boolean(token));
    const [authError, setAuthError] = useState('');

    useEffect(() => {
        let isCurrent = true;

        async function restoreSession() {
            if (!token) {
                setUser(null);
                setCheckingSession(false);
                return;
            }

            setCheckingSession(true);
            try {
                const profile = await api.me();
                if (isCurrent) {
                    setUser(profile);
                    setAuthError('');
                }
            } catch (error) {
                if (isCurrent) {
                    clearToken();
                    setToken(null);
                    setUser(null);
                    setAuthError(error.message);
                }
            } finally {
                if (isCurrent) {
                    setCheckingSession(false);
                }
            }
        }

        restoreSession();
        return () => {
            isCurrent = false;
        };
    }, [token]);

    async function signIn(email, password) {
        const result = await api.login(email, password);
        saveToken(result.access_token);
        setToken(result.access_token);
        setUser(result.user);
        setAuthError('');
    }

    async function signOut() {
        await api.logout();
        clearToken();
        setToken(null);
        setUser(null);
        setAuthError('');
    }

    return (
        <AuthContext.Provider value={{ user, checkingSession, authError, signIn, signOut }}>
            {children}
        </AuthContext.Provider>
    );
}

function ErrorNotice({ error }) {
    if (!error) {
        return null;
    }

    const fieldErrors = Object.values(error.errors || {}).flat();

    return (
        <div className="notice notice-error" role="alert">
            <strong>{error.message || error}</strong>
            {fieldErrors.length > 0 && (
                <ul>
                    {fieldErrors.map((message, index) => <li key={`${message}-${index}`}>{message}</li>)}
                </ul>
            )}
        </div>
    );
}

function Header() {
    const { user, signOut } = useAuth();
    const [error, setError] = useState('');
    const navigate = useNavigate();

    async function handleSignOut() {
        setError('');
        try {
            await signOut();
            navigate('/');
        } catch (requestError) {
            setError(requestError.message);
        }
    }

    return (
        <>
            <header className="site-header">
                <Link className="brand" to="/" aria-label="Ruang Baca, beranda">
                    <span className="brand-mark">rb.</span>
                    <span>ruang baca</span>
                </Link>
                <nav className="main-nav" aria-label="Navigasi utama">
                    <Link to="/">Artikel</Link>
                    {user ? (
                        <>
                            <Link to="/dashboard">Kelola tulisan</Link>
                            <span className="user-name">{user.name}</span>
                            <button className="text-button" onClick={handleSignOut} type="button">Keluar</button>
                        </>
                    ) : (
                        <>
                            <Link to="/login">Masuk</Link>
                            <Link className="button button-small" to="/register">Buat akun</Link>
                        </>
                    )}
                </nav>
            </header>
            {error && <div className="header-error"><ErrorNotice error={error} /></div>}
        </>
    );
}

function PostCard({ post }) {
    const date = post.created_at
        ? new Date(post.created_at).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })
        : '';

    return (
        <article className="post-card">
            <div className="post-meta">
                <span className="post-category">Catatan</span>
                {date && <time dateTime={post.created_at}>{date}</time>}
            </div>
            <h2>{post.title}</h2>
            <p className="post-content">{post.content}</p>
            {post.file_url && (
                <a className="attachment-link" href={post.file_url} target="_blank" rel="noreferrer">
                    <span aria-hidden="true">↗</span> Lampiran: {post.file_name}
                </a>
            )}
        </article>
    );
}

function HomePage() {
    const { user, authError } = useAuth();
    const [posts, setPosts] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [retry, setRetry] = useState(0);

    useEffect(() => {
        let isCurrent = true;

        async function loadPosts() {
            setLoading(true);
            setError('');
            try {
                const results = await api.getPosts();
                if (isCurrent) {
                    setPosts(results);
                }
            } catch (requestError) {
                if (isCurrent) {
                    setError(requestError.message);
                }
            } finally {
                if (isCurrent) {
                    setLoading(false);
                }
            }
        }

        loadPosts();
        return () => {
            isCurrent = false;
        };
    }, [retry]);

    return (
        <main>
            {authError && (
                <div className="page-notice">
                    <ErrorNotice error={`Sesi sebelumnya tidak dapat dipulihkan: ${authError}`} />
                </div>
            )}
            <section className="hero">
                <p className="eyebrow">RUANG UNTUK IDE DAN CERITA</p>
                <h1>Tulisan yang layak<br /><em>untuk dibaca.</em></h1>
                <p className="hero-copy">
                    Kumpulan cerita, gagasan, dan catatan kecil dari para penulis.
                </p>
                {user ? (
                    <Link className="button" to="/dashboard">Mulai menulis <span aria-hidden="true">↗</span></Link>
                ) : (
                    <Link className="button" to="/register">Bagikan tulisanmu <span aria-hidden="true">↗</span></Link>
                )}
                <div className="hero-decoration" aria-hidden="true">✳</div>
            </section>

            <section className="posts-section">
                <div className="section-heading">
                    <div>
                        <p className="eyebrow">DARI KOMUNITAS</p>
                        <h2>Tulisan terbaru</h2>
                    </div>
                    <span className="post-count">{posts.length} artikel</span>
                </div>

                {loading ? (
                    <p className="empty-state">Memuat artikel…</p>
                ) : error ? (
                    <div className="empty-state">
                        <ErrorNotice error={error} />
                        <button className="button button-outline" onClick={() => setRetry((value) => value + 1)} type="button">
                            Coba lagi
                        </button>
                        <p className="setup-hint">Pastikan Laravel API berjalan di <code>http://localhost:8000</code>.</p>
                    </div>
                ) : posts.length ? (
                    <div className="post-grid">
                        {posts.map((post) => <PostCard key={post.id} post={post} />)}
                    </div>
                ) : (
                    <p className="empty-state">Belum ada tulisan. Jadilah yang pertama berbagi cerita.</p>
                )}
            </section>
        </main>
    );
}

function AuthPage({ mode }) {
    const isRegister = mode === 'register';
    const [name, setName] = useState('');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState(null);
    const [submitting, setSubmitting] = useState(false);
    const location = useLocation();
    const navigate = useNavigate();
    const { user, signIn } = useAuth();
    const notice = location.state?.notice;

    if (user) {
        return <Navigate to="/dashboard" replace />;
    }

    async function handleSubmit(event) {
        event.preventDefault();
        setError(null);
        setSubmitting(true);

        try {
            if (isRegister) {
                await api.register(name, email, password);
                navigate('/login', { replace: true, state: { notice: 'Akun berhasil dibuat. Silakan masuk.' } });
            } else {
                await signIn(email, password);
                navigate('/dashboard', { replace: true });
            }
        } catch (requestError) {
            setError(requestError);
        } finally {
            setSubmitting(false);
        }
    }

    return (
        <main className="auth-page">
            <div className="auth-aside">
                <p className="eyebrow">RUANG BACA</p>
                <h1>{isRegister ? 'Mulai ceritamu di sini.' : 'Senang melihatmu kembali.'}</h1>
                <p>{isRegister ? 'Buat ruang untuk berbagi gagasan dan cerita dengan komunitas.' : 'Masuk dan lanjutkan membagikan tulisanmu.'}</p>
            </div>
            <section className="auth-card">
                <p className="eyebrow">{isRegister ? 'AKUN BARU' : 'SELAMAT DATANG KEMBALI'}</p>
                <h2>{isRegister ? 'Buat akun' : 'Masuk ke akun'}</h2>
                {notice && <div className="notice notice-success" role="status">{notice}</div>}
                <ErrorNotice error={error} />
                <form className="form-stack" onSubmit={handleSubmit}>
                    {isRegister && (
                        <label>
                            Nama
                            <input autoComplete="name" maxLength="100" onChange={(event) => setName(event.target.value)} required value={name} />
                        </label>
                    )}
                    <label>
                        Email
                        <input autoComplete="email" onChange={(event) => setEmail(event.target.value)} required type="email" value={email} />
                    </label>
                    <label>
                        Kata sandi
                        <input autoComplete={isRegister ? 'new-password' : 'current-password'} minLength={isRegister ? 8 : undefined} onChange={(event) => setPassword(event.target.value)} required type="password" value={password} />
                        {isRegister && <span className="field-hint">Minimal 8 karakter.</span>}
                    </label>
                    <button className="button button-full" disabled={submitting} type="submit">
                        {submitting ? 'Memproses…' : isRegister ? 'Daftar' : 'Masuk'}
                    </button>
                </form>
                <p className="auth-switch">
                    {isRegister ? 'Sudah punya akun?' : 'Belum punya akun?'}{' '}
                    <Link to={isRegister ? '/login' : '/register'}>{isRegister ? 'Masuk' : 'Daftar'}</Link>
                </p>
            </section>
        </main>
    );
}

function ProtectedRoute({ children }) {
    const { user, checkingSession } = useAuth();
    const location = useLocation();

    if (checkingSession) {
        return <p className="loading-screen">Memeriksa sesi…</p>;
    }
    if (!user) {
        return <Navigate to="/login" replace state={{ from: location }} />;
    }
    return children;
}

function DashboardPage() {
    const { user } = useAuth();
    const [posts, setPosts] = useState([]);
    const [title, setTitle] = useState('');
    const [content, setContent] = useState('');
    const [file, setFile] = useState(null);
    const [removeFile, setRemoveFile] = useState(false);
    const [editingPost, setEditingPost] = useState(null);
    const [formError, setFormError] = useState(null);
    const [listError, setListError] = useState('');
    const [loading, setLoading] = useState(true);
    const [submitting, setSubmitting] = useState(false);
    const [retry, setRetry] = useState(0);

    useEffect(() => {
        let isCurrent = true;

        async function loadPosts() {
            setLoading(true);
            setListError('');
            try {
                const results = await api.getPosts();
                if (isCurrent) {
                    setPosts(results.filter((post) => Number(post.user_id) === Number(user.id)));
                }
            } catch (requestError) {
                if (isCurrent) {
                    setListError(requestError.message);
                }
            } finally {
                if (isCurrent) {
                    setLoading(false);
                }
            }
        }

        loadPosts();
        return () => {
            isCurrent = false;
        };
    }, [retry, user.id]);

    function resetForm() {
        setTitle('');
        setContent('');
        setFile(null);
        setRemoveFile(false);
        setEditingPost(null);
        setFormError(null);
    }

    function startEditing(post) {
        setEditingPost(post);
        setTitle(post.title);
        setContent(post.content);
        setFile(null);
        setRemoveFile(false);
        setFormError(null);
        window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    async function handleSave(event) {
        event.preventDefault();
        setFormError(null);

        if (file && file.size > 5 * 1024 * 1024) {
            setFormError(new Error('Ukuran file maksimal 5 MB.'));
            return;
        }

        setSubmitting(true);
        try {
            await api.savePost(editingPost?.id, { title, content, file, removeFile });
            resetForm();
            setRetry((value) => value + 1);
        } catch (requestError) {
            setFormError(requestError);
        } finally {
            setSubmitting(false);
        }
    }

    async function handleDelete(post) {
        if (!window.confirm(`Hapus tulisan “${post.title}”?`)) {
            return;
        }

        setListError('');
        try {
            await api.deletePost(post.id);
            setRetry((value) => value + 1);
            if (editingPost?.id === post.id) {
                resetForm();
            }
        } catch (requestError) {
            setListError(requestError.message);
        }
    }

    return (
        <main className="dashboard">
            <div className="dashboard-heading">
                <div>
                    <p className="eyebrow">RUANG KREATOR</p>
                    <h1>Tulisan saya</h1>
                    <p>Halo, {user.name}. Kelola dan bagikan ceritamu di sini.</p>
                </div>
                <Link className="button button-outline" to="/">Lihat artikel <span aria-hidden="true">↗</span></Link>
            </div>

            <div className="dashboard-layout">
                <section className="editor-card">
                    <p className="eyebrow">{editingPost ? 'PERBARUI ARTIKEL' : 'TULIS SESUATU'}</p>
                    <h2>{editingPost ? 'Edit tulisan' : 'Artikel baru'}</h2>
                    <ErrorNotice error={formError} />
                    <form className="form-stack" onSubmit={handleSave}>
                        <label>
                            Judul
                            <input maxLength="200" onChange={(event) => setTitle(event.target.value)} required value={title} />
                        </label>
                        <label>
                            Isi tulisan
                            <textarea onChange={(event) => setContent(event.target.value)} required rows="8" value={content} />
                        </label>
                        <label>
                            Lampiran <span className="field-hint">(opsional, maksimal 5 MB)</span>
                            <input
                                accept=".jpg,.jpeg,.png,.gif,.webp,.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.zip"
                                onChange={(event) => {
                                    setFile(event.target.files?.[0] || null);
                                    setRemoveFile(false);
                                }}
                                type="file"
                            />
                        </label>
                        {editingPost?.file_name && (
                            <label className="checkbox-label">
                                <input checked={removeFile} onChange={(event) => setRemoveFile(event.target.checked)} type="checkbox" />
                                Hapus lampiran saat disimpan ({editingPost.file_name})
                            </label>
                        )}
                        <div className="form-actions">
                            <button className="button" disabled={submitting} type="submit">
                                {submitting ? 'Menyimpan…' : editingPost ? 'Simpan perubahan' : 'Terbitkan artikel'}
                            </button>
                            {editingPost && <button className="text-button" onClick={resetForm} type="button">Batal</button>}
                        </div>
                    </form>
                </section>

                <section className="manage-section">
                    <div className="manage-heading">
                        <h2>Artikel terbit</h2>
                        <span className="post-count">{posts.length}</span>
                    </div>
                    <ErrorNotice error={listError} />
                    {loading ? (
                        <p className="empty-state">Memuat tulisan…</p>
                    ) : listError ? (
                        <button className="button button-outline" onClick={() => setRetry((value) => value + 1)} type="button">Coba lagi</button>
                    ) : posts.length ? (
                        <div className="manage-list">
                            {posts.map((post) => (
                                <article className="manage-post" key={post.id}>
                                    <div>
                                        <h3>{post.title}</h3>
                                        <p>{post.content}</p>
                                        {post.file_name && <span className="manage-attachment">Lampiran · {post.file_name}</span>}
                                    </div>
                                    <div className="manage-actions">
                                        <button className="text-button" onClick={() => startEditing(post)} type="button">Edit</button>
                                        <button className="text-button text-danger" onClick={() => handleDelete(post)} type="button">Hapus</button>
                                    </div>
                                </article>
                            ))}
                        </div>
                    ) : (
                        <p className="empty-state">Tulisanmu akan muncul di sini setelah diterbitkan.</p>
                    )}
                </section>
            </div>
        </main>
    );
}

function App() {
    return (
        <AuthProvider>
            <div className="app-shell">
                <Header />
                <Routes>
                    <Route element={<HomePage />} path="/" />
                    <Route element={<AuthPage mode="login" />} path="/login" />
                    <Route element={<AuthPage mode="register" />} path="/register" />
                    <Route
                        element={
                            <ProtectedRoute>
                                <DashboardPage />
                            </ProtectedRoute>
                        }
                        path="/dashboard"
                    />
                    <Route element={<Navigate to="/" replace />} path="*" />
                </Routes>
                <footer className="site-footer">
                    <Link className="brand" to="/"><span className="brand-mark">rb.</span><span>ruang baca</span></Link>
                    <span>Tempat cerita menemukan pembacanya.</span>
                </footer>
            </div>
        </AuthProvider>
    );
}

export default App;
