/**
 * @file Provides the live chat interface used for live chat. Parent pages pass in the information
 * to display; this file groups the related presentation and interaction code.
 */

import Script from "next/script";

/**
 * Smartsupp live chat. Rendered from the root layout when a chat key is set (Admin → Site settings
 * → Business profile → Live chat) and the viewer isn't staff (staff answer chats from the
 * Smartsupp dashboard / app). The chat loader is added 2 seconds after the page becomes
 * interactive, so it never slows down the first paint but no longer waits for every image on the
 * page to finish downloading (which made it appear 11–15 s after a reload). The widget hides while one of our own dialogs is open (html.pp-modal-open, see
 * globals.css).
 *
 * Styled to match the site : blue (signal, #0077cc) bubble, bottom-right
 * with the same 24px inset as the WhatsApp button, which sits bottom-left, so the two never overlap.
 * The chat box speaks the page language (Spanish on /es pages).
 */
export function LiveChat({ chatKey, locale = "en" }: { chatKey: string; locale?: "en" | "es" }) {
  const init = `
var _smartsupp = _smartsupp || {};
_smartsupp.key = ${JSON.stringify(chatKey)};
_smartsupp.color = '#0077cc';
_smartsupp.alignX = 'right';
_smartsupp.alignY = 'bottom';
_smartsupp.offsetX = 24;
_smartsupp.offsetY = 24;
window.smartsupp||(function(d) {
  var o=smartsupp=function(){ o._.push(arguments)};o._=[];
  setTimeout(function() {
    var s=d.getElementsByTagName('script')[0],c=d.createElement('script');
    c.type='text/javascript';c.charset='utf-8';c.async=true;
    c.src='https://www.smartsuppchat.com/loader.js?';s.parentNode.insertBefore(c,s);
  }, 2000);
})(document);
smartsupp('language', ${JSON.stringify(locale)});
`;
  return (
    <Script
      id="smartsupp-chat"
      strategy="afterInteractive"
      dangerouslySetInnerHTML={{ __html: init }}
    />
  );
}
