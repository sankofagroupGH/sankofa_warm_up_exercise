import { Outlet } from 'react-router-dom'
import Brand from '../components/common/Brand.jsx'

function PublicLayout() {
  return (
    <main className="public-layout">
      <div className="public-layout__brand"><Brand /></div>
      <Outlet />
      <p className="public-layout__footer">A calmer place for your to-dos.</p>
    </main>
  )
}

export default PublicLayout
