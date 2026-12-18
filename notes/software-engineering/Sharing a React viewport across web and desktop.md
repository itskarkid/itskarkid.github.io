---
type: article
title: Sharing a React viewport across web and desktop
folder: software-engineering
stage: evergreen
confidence: practical
created: 2025-09-25
lastTended: 2025-09-25
summary: Using a transparent web view over a native window host and a platform-aware service layer to share one React viewport component across web and desktop.
tags:
  - software-engineering
  - react
  - architecture
  - cross-platform
  - desktop
  - rendering
publish: true
---

When an application shares a React interface across web and desktop, menus, sidebars and forms usually travel well between both targets. The drawing viewport is where that symmetry breaks down. On the web, graphics render into an HTML canvas inside the DOM. On desktop, a graphics-heavy application often relies on a native operating-system window host for its drawing surface.

## Separating the viewport from rendering

A common misconception is treating the viewport as the renderer. In practice, a viewport is only the target drawing area, whether that surface is an HTML canvas in a browser or a native window hosted by the operating system. The rendering engine does the drawing. The viewport supplies the surface and notifies the rendering engine when the user interacts with it; the engine then updates the scene through draw calls.

Once you draw that boundary clearly, the difference between web and desktop shrinks. React does not need to know how pixels are painted, whether the renderer underneath is immediate-mode or uses an approach like [[Batching and replaying a 2D canvas renderer|batching and replaying a 2D canvas renderer]]. It only needs a consistent way to host the drawing region, place controls around it, and route user events to whichever backend owns the surface.

## Why a native window host splits the UI

Embedding a native OS window host directly into a desktop layout that also uses a React WebView introduces four practical problems:

1. HTML elements cannot be drawn over a native window host sitting in front of the WebView, so floating toolbars and menus get clipped behind the drawing area.
2. User input arriving on the native window host has to be captured separately from web events to update the scene.
3. Teams end up maintaining two separate viewport components and interaction paths for web and desktop.
4. Managing the native window's creation, resizing and teardown leaks platform-specific lifecycle logic into the UI layer.

## Placing the native host behind a transparent WebView

The core compositing change is to invert the stacking order on desktop. Place the native OS window host behind the WebView component, and make the WebView background transparent across the viewport region so the native drawing surface shows straight through it.

![[viewport-transparent-layering.png|Two-part diagram showing first the boundary between rendering engine and viewport, and second how placing the native OS window host behind a transparent WebView allows HTML overlays above the drawing while capturing events in the web layer and forwarding them to the native host.]]

*Figure 1. Separating viewport responsibilities from rendering (left), and inverting the desktop layer stack so HTML overlays sit above a native drawing surface (right).*

Because the WebView sits in front, React menus and floating overlays draw above the viewport without getting clipped. Mouse, wheel and keyboard events over the viewport also land in the web layer first, so the shared React component captures them and forwards them to the native host instead of relying on a separate native input handler.

## Routing one React component through a service layer

With layering and event capture unified at the UI edge, a single React viewport component can work across both platforms as long as platform differences stay behind a service boundary.

![[viewport-unified-architecture.png|Architecture diagram showing a shared React viewport component and shared viewport state communicating with a central viewport service that branches by runtime environment either to a local web canvas adapter or across a WebView bridge to a desktop host container and native window host.]]

*Figure 2. Cross-platform routing from a single React viewport component to either a local HTML canvas adapter or a desktop host bridge.*

In the web layer, the shared React viewport component forwards user interactions to a central viewport service, while a shared viewport state layer exchanges requests and responses with that service for the rest of the UI tree. Inside the service, a runtime check determines whether the application is running on web or desktop:

- On the web, the service routes calls to a web canvas adapter that binds directly to the HTML canvas and returns responses to the service.
- On desktop, the service routes calls through a desktop adapter, a request controller that packages and tracks viewport commands, and a bridge client that sends messages across the WebView boundary.

On the desktop host side, a bridge endpoint receives those forwarded messages and passes them to a desktop host container attached to the parent application window. That host container owns the native window host's lifecycle, forwards each message to the native drawing surface positioned behind the transparent WebView, and returns responses back across the bridge to the web layer.

Moving lifecycle ownership into the service and host container keeps the React component platform-agnostic. UI developers work against one viewport component and one event model, while native window attachment and teardown stay isolated in the desktop host layer.

## Trade-offs and boundaries to manage

Because the native drawing surface sits behind the WebView and outside DOM layout, resizing panes, collapsing sidebars or moving the viewport cutout in React must notify the desktop host so the native window stays aligned with the transparent region.

Pointer handling needs equally clear boundaries. Floating HTML controls sitting over the transparent area should consume their own clicks and hover events, while events landing on the empty viewport cutout should reach the forwarding pipeline without getting swallowed by stray invisible wrappers.

High-frequency interactions such as dragging or zooming also cross a WebView-to-host bridge on desktop, so forwarded event payloads need to stay compact and avoid unnecessary synchronous round-trips. Within those constraints, placing the native host behind a transparent WebView lets web and desktop share one React viewport and one UI event path while keeping HTML overlays working above the drawing.
