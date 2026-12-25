export default function Header({ tabs, activeTab, theme, onToggleTheme }) {
  const themeLabel = theme === 'dark' ? 'Light mode' : 'Dark mode'

  return (
    <header className="site-header">
      <div className="site-header-top">
        <div className="brand">
          <h1><a href="#home">BYOF</a></h1>
          <p>Build Your Own Feed</p>
        </div>
        <button
          type="button"
          className="text-button theme-toggle"
          onClick={onToggleTheme}
          aria-label={`Switch to ${themeLabel.toLowerCase()}`}
        >
          {themeLabel}
        </button>
      </div>

      <nav aria-label="Main navigation" className="site-nav">
        {Object.entries(tabs).map(([id, label]) => (
          <a
            key={id}
            href={`#${id}`}
            aria-current={activeTab === id ? 'page' : undefined}
          >
            {label}
          </a>
        ))}
      </nav>
    </header>
  )
}
