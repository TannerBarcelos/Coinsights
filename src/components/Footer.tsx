export function Footer() {
  return (
    <footer className="footer">
      <div className="container footer__inner">
        <span>
          Data provided by{' '}
          <a
            href="https://www.coinlore.com/"
            target="_blank"
            rel="noopener noreferrer"
            className="footer__link"
          >
            CoinLore
          </a>
        </span>
        <span>Prices in USD · Timestamps in UTC · Informational only</span>
      </div>
    </footer>
  )
}
