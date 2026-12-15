import { Link } from "react-router-dom";
import "../styles/Home.css";
import { HeartHandshake } from "lucide-react";

function Home() {

    return (
        <div className="home">

            {/* Navbar */}
            <nav className="navbar">
                <div className="logo">
                    <HeartHandshake size={30} />
                    Care<span>Connect</span>
                </div>


                <div className="nav-buttons">
                    <Link to="/login">
                    <button className="login-btn">Login</button>
                    </Link>
                    <Link to="/roles">
                    <button className="login-btn">Register</button>
                    </Link>
                </div>
            </nav>
            {/* Hero Section */}
            <section className="hero" id="home">
                <div className="hero-content">
                    <p className="tagline">
                        GIVE MORE. WASTE LESS. CARE MORE.
                    </p>

                    <h1>
                        Small Acts of Giving,
                        <span> Big Changes in Lives.</span>
                    </h1>

                    <p className="hero-description">
                        CareConnect brings donors and people in need together.
                        Share what you have, support those who need it, and
                        create a better community.
                    </p>

                    <div className="hero-buttons">
                        <Link to="/roles">
                        <button className="primary-btn">Get Started</button>
                        </Link>
                    </div>
                </div>

                <div className="hero-image">
                    <div className="hero-card">
                        <div className="hero-emoji">🤝</div>
                        <h3>Give with Purpose</h3>
                        <p>Every donation can change a life.</p>
                    </div>
                </div>
            </section>

            {/* Footer */}
            <footer className="footer">
                <h2>CareConnect</h2>
                <p>Connecting generosity with those who need it.</p>
                <p>© 2026 CareConnect. All rights reserved.</p>
            </footer>

        </div>
    );
}

export default Home;
