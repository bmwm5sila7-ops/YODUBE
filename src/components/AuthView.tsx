import React, { useState } from 'react';
import { Eye, EyeOff, Lock, ShieldCheck, Sparkles } from 'lucide-react';
import { PublicUser } from '../../shared/types';
import { api, setAuthToken } from '../services/api';

interface AuthViewProps {
  onSuccess: (user: PublicUser) => void;
  onCancel: () => void;
}

export const AuthView: React.FC<AuthViewProps> = ({ onSuccess, onCancel }) => {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res =
        mode === 'login'
          ? await api.login(email, password)
          : await api.register(name, email, password);
      setAuthToken(res.token);
      onSuccess(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Autentifikatsiyada xatolik');
    } finally {
      setLoading(false);
    }
  };

  const handleDemoLogin = async () => {
    setError(null);
    setLoading(true);
    try {
      const res = await api.login('demo@youdube.uz', 'DemoYoudube2026!');
      setAuthToken(res.token);
      onSuccess(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Demo hisobga kirishda xatolik');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-md py-6">
      <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-6 sm:p-8">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold tracking-tight text-zinc-950 dark:text-zinc-50">
            {mode === 'login' ? 'Hisobga kirish' : 'Ro‘yxatdan o‘tish'}
          </h1>
          <Lock className="h-5 w-5 text-[#F25C05]" />
        </div>
        <p className="mt-1.5 text-sm text-zinc-600 dark:text-zinc-400">
          {mode === 'login'
            ? 'Izoh yozish, video yuklash va obunalarni boshqarish uchun kiring.'
            : 'Youdube platformasida shaxsiy ijodkor kanalingizni oching.'}
        </p>

        {/* Quick 1-click Demo Login */}
        <button
          type="button"
          onClick={() => void handleDemoLogin()}
          disabled={loading}
          className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl border border-[#F25C05]/40 bg-[#F25C05]/10 px-4 py-2.5 text-xs font-semibold text-[#F25C05] hover:bg-[#F25C05]/15 transition-colors"
        >
          <Sparkles className="h-4 w-4" />
          <span>Demo hisob bilan bir zumda kirish (demo@youdube.uz)</span>
        </button>

        <div className="my-5 flex items-center gap-3 text-xs text-zinc-400">
          <span className="h-px flex-1 bg-zinc-200 dark:bg-zinc-800" />
          <span>yoki</span>
          <span className="h-px flex-1 bg-zinc-200 dark:bg-zinc-800" />
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          {mode === 'register' && (
            <div>
              <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                Ism va kanal nomi
              </label>
              <input
                type="text"
                required
                minLength={2}
                maxLength={60}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Masalan: Dilshod Studio"
                className="mt-1.5 w-full rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 px-3.5 py-2.5 text-sm text-zinc-950 dark:text-zinc-50 focus:border-[#F25C05] focus:outline-none"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300">
              Elektron pochta
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="ism@misol.uz"
              className="mt-1.5 w-full rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 px-3.5 py-2.5 text-sm text-zinc-950 dark:text-zinc-50 focus:border-[#F25C05] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300">
              Parol
            </label>
            <div className="relative mt-1.5">
              <input
                type={showPassword ? 'text' : 'password'}
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Kamida 8 ta belgi (harf va raqam)"
                className="w-full rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 px-3.5 py-2.5 pr-10 text-sm text-zinc-950 dark:text-zinc-50 focus:border-[#F25C05] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPassword((s) => !s)}
                aria-label="Parolni ko‘rsatish"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-zinc-400 hover:text-zinc-600"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          {error && (
            <div className="rounded-xl border border-red-300 dark:border-red-900 bg-red-50 dark:bg-red-950/40 px-3.5 py-2.5 text-xs text-red-700 dark:text-red-300">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-[#F25C05] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#D94E04] disabled:opacity-50 transition-colors"
          >
            {loading
              ? 'Tekshirilmoqda...'
              : mode === 'login'
                ? 'Kirish'
                : 'Hisob yaratish'}
          </button>
        </form>

        <div className="mt-5 flex items-center justify-between text-xs text-zinc-600 dark:text-zinc-400">
          <button
            type="button"
            onClick={() => {
              setMode((m) => (m === 'login' ? 'register' : 'login'));
              setError(null);
            }}
            className="font-semibold text-[#F25C05] hover:underline"
          >
            {mode === 'login' ? 'Yangi hisob yaratish' : 'Allaqachon hisobim bor'}
          </button>
          <button type="button" onClick={onCancel} className="hover:underline">
            Ortga
          </button>
        </div>

        <p className="mt-5 flex items-start gap-2 rounded-xl bg-zinc-100 dark:bg-zinc-950 p-3 text-[11px] leading-relaxed text-zinc-500 dark:text-zinc-400">
          <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600 mt-0.5" />
          <span>
            Parollar serverda scrypt algoritmi bilan xeshlanadi, sessiya tokeni esa xavfsiz xotirada saqlanadi.
          </span>
        </p>
      </div>
    </div>
  );
};
