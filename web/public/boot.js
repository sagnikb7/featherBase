(() => {
  const root = document.documentElement
  const colors = { light: '#f5f3ec', dark: '#0c1210', midnight: '#09091a' }
  let preference = 'dark'
  try {
    const saved = JSON.parse(localStorage.getItem('featherbase-settings') || 'null')
    if (saved)
      preference = saved.theme
  }
  catch {}
  const system = matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
  const mode = Object.hasOwn(colors, preference) ? preference : system
  root.classList.toggle('dark', mode !== 'light')
  root.classList.toggle('midnight', mode === 'midnight')
  document.querySelector('meta[name="theme-color"]').content = colors[mode]
})()
