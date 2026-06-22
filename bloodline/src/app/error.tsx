"use client";
import React from "react";

export default function Error500() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-100">
      <div className="p-8 bg-white rounded-lg shadow-md text-center">
        <h1 className="text-4xl font-bold text-red-600 mb-4">500 – Server Error</h1>
        <p className="text-gray-600 mb-6">Oops! Something went wrong on our end. Please try again later.</p>
        <a href="/" className="inline-block px-6 py-2 bg-red-600 text-white rounded hover:bg-red-700 transition">
          Go Home
        </a>
      </div>
    </div>
  );
}
