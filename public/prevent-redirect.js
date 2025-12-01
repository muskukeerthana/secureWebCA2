
// public/js/prevent-redirect.js
// Dev helper: temporarily prevent automatic redirect to dashboard.
// This leaves session intact but blocks immediate redirect for a short time.
(function preventAutoRedirect() {
const realAssign = window.location.assign;
const realReplace = window.location.replace;

window.location.assign = function(url) {
    console.log('Blocked navigation to:', url);
    return false;
};

  window.location.replace = function(url) {
    console.log('Blocked replace to:', url);
    return false;
  };

  setTimeout(() => {
    window.location.assign = realAssign;
    window.location.replace = realReplace;
    console.log('Dev: navigation restored');
  }, 5000);
})();
