import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import path from "node:path";

// Build the plugin as an IIFE that consumes React + SDK from the host page.
// React is NOT bundled — the host already provides it via window.__HERMES_PLUGIN_SDK__.React.
// We rewrite bare `react` / `react/jsx-runtime` imports to an adapter that pulls from the SDK.
export default defineConfig({
  plugins: [
    {
      name: "sdk-react-shim",
      enforce: "pre",
      resolveId(source) {
        if (source === "react" || source === "react/jsx-runtime" || source === "react/jsx-dev-runtime") {
          return "\0virtual:sdk-react";
        }
        return null;
      },
      load(id) {
        if (id === "\0virtual:sdk-react") {
          // Re-export the host's React instance. Named exports cover both the
          // classic JSX transform (createElement / Fragment) and the automatic
          // runtime (jsx / jsxs / jsxDEV), plus any direct `import { useState }`
          // or `import * as React` usage.
          return `
            const SDK = window.__HERMES_PLUGIN_SDK__;
            const React = SDK.React;
            const {
              createElement, cloneElement, isValidElement, createRef, forwardRef,
              memo, lazy, Suspense, Children, Component, PureComponent, Fragment,
              StrictMode,
            } = React;
            const { useState, useEffect, useCallback, useMemo, useRef, useContext, createContext, useReducer, useLayoutEffect, useImperativeHandle, useDebugValue, useId, useTransition, useDeferredValue, useSyncExternalStore } = (() => {
              const hooks = SDK.hooks || {};
              const fromReact = React;
              return {
                useState: hooks.useState || fromReact.useState,
                useEffect: hooks.useEffect || fromReact.useEffect,
                useCallback: hooks.useCallback || fromReact.useCallback,
                useMemo: hooks.useMemo || fromReact.useMemo,
                useRef: hooks.useRef || fromReact.useRef,
                useContext: hooks.useContext || fromReact.useContext,
                createContext: hooks.createContext || fromReact.createContext,
                useReducer: fromReact.useReducer,
                useLayoutEffect: fromReact.useLayoutEffect,
                useImperativeHandle: fromReact.useImperativeHandle,
                useDebugValue: fromReact.useDebugValue,
                useId: fromReact.useId,
                useTransition: fromReact.useTransition,
                useDeferredValue: fromReact.useDeferredValue,
                useSyncExternalStore: fromReact.useSyncExternalStore,
              };
            })();
            const jsx = createElement;
            const jsxs = createElement;
            const jsxDEV = createElement;
            export default React;
            export {
              React,
              createElement, cloneElement, isValidElement, createRef, forwardRef,
              memo, lazy, Suspense, Children, Component, PureComponent, Fragment,
              StrictMode,
              useState, useEffect, useCallback, useMemo, useRef, useContext,
              createContext, useReducer, useLayoutEffect, useImperativeHandle,
              useDebugValue, useId, useTransition, useDeferredValue, useSyncExternalStore,
              jsx, jsxs, jsxDEV,
            };
          `;
        }
        return null;
      },
    },
    react({ jsxRuntime: "classic" }),
  ],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "src"),
    },
  },
  build: {
    // Write directly into the `dashboard/` folder that Hermes scans for plugins.
    outDir: "dashboard/dist",
    emptyOutDir: true,
    cssCodeSplit: false,
    lib: {
      entry: path.resolve(__dirname, "src/index.tsx"),
      formats: ["iife"],
      name: "HermesDashboardPlugin",
      fileName: () => "index.js",
    },
    rollupOptions: {
      output: {
        assetFileNames: (info) => {
          if (info.name && info.name.endsWith(".css")) return "style.css";
          return "assets/[name][extname]";
        },
      },
    },
    target: "es2020",
    minify: "esbuild",
  },
});
