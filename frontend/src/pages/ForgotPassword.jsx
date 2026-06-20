import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import Logo from "../components/Logo";

export default function ForgotPassword() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = (e) => {
    e.preventDefault();
    setSubmitted(true);
    setMessage("If that email is registered, we have sent reset instructions.");
  };

  return (
    <div className="min-h-screen bg-[#0F0A1E] flex items-center justify-center relative overflow-hidden">
      <div className="absolute top-[-150px] left-[-150px] w-[500px] h-[500px] bg-[#A855F7] opacity-[0.07] rounded-full blur-[140px] animate-pulse"></div>
      <div className="absolute bottom-[-150px] right-[-150px] w-[500px] h-[500px] bg-[#7C3AED] opacity-[0.07] rounded-full blur-[140px] animate-pulse"></div>

      <div className="w-full max-w-md px-6 py-12">
        <div className="bg-[#1A0F35] border border-[#3B1F6B] rounded-3xl p-8 shadow-2xl shadow-purple-900/20">
          <div className="mb-7 text-center">
            <div className="inline-flex items-center gap-2 bg-[#A855F7] bg-opacity-10 border border-[#A855F7] border-opacity-20 rounded-full px-3 py-1 mb-4 mx-auto">
              <div className="w-1.5 h-1.5 rounded-full bg-[#A855F7] animate-pulse"></div>
              <p className="text-[#A855F7] text-xs tracking-widest uppercase">Password recovery</p>
            </div>
            <h2 className="text-3xl font-bold text-white leading-tight">Forgot your password?</h2>
            <p className="text-gray-500 mt-2 text-sm">Enter your email and we’ll send recovery instructions.</p>
          </div>

          {message && (
            <div className="mb-5 flex items-center gap-2 bg-emerald-900 bg-opacity-20 border border-emerald-800 rounded-xl px-4 py-3">
              <i className="ti ti-check-circle text-emerald-400 text-sm" />
              <p className="text-emerald-300 text-xs">{message}</p>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label className="text-gray-400 text-xs tracking-widest uppercase mb-2 block">Email Address</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                placeholder="you@company.com"
                className="w-full bg-[#0F0A1E] border border-[#3B1F6B] text-white rounded-xl px-4 py-3.5 focus:outline-none focus:border-[#A855F7] focus:ring-1 focus:ring-[#A855F7] transition placeholder-gray-700 text-sm"
              />
            </div>

            <button
              type="submit"
              className="w-full bg-gradient-to-r from-[#A855F7] to-[#7C3AED] hover:from-[#9333EA] hover:to-[#6D28D9] active:scale-95 text-white font-semibold py-3.5 rounded-xl transition text-sm tracking-wide shadow-lg shadow-purple-900/40"
            >
              {submitted ? "Resend Instructions" : "Send reset link"}
            </button>
          </form>

          <div className="text-center mt-6">
            <button
              type="button"
              onClick={() => navigate("/")}
              className="text-gray-500 text-xs hover:underline"
            >
              Back to sign in
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
