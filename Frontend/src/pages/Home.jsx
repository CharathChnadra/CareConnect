import { Link } from "react-router-dom";
import "../styles/Home.css";

function Home() {
    const categories = [
        { icon: "🍱", title: "Food", description: "Share meals with people in need." },
        { icon: "👕", title: "Clothes", description: "Donate clothes and make a difference." },
        { icon: "📚", title: "Books", description: "Help someone access education." },
        { icon: "💻", title: "Electronics", description: "Give unused devices a new purpose." },
        { icon: "💊", title: "Medical Supplies", description: "Support people with essential supplies." },
        { icon: "❤️", title: "Other Donations", description: "Share anything useful with others." }
    ];

    return (
        <div className="home">

            {/* Navbar */}
            <nav className="navbar">
                <div className="logo">
                    Care<span>Connect</span>
                </div>

                <div className="nav-links">
                    <a href="#home">Home</a>
                    <a href="#about">About</a>
                    <a href="#categories">Categories</a>
                    <a href="#how-it-works">How It Works</a>
                </div>

                <div className="nav-buttons">
                    <Link to="/login">
                    <button className="login-btn">Login</button>
                    </Link>
                    <Link to="/roles">
                    <button className="register-btn">Get Started</button>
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
                        <button className="primary-btn">Start Donating</button>
                        </Link>
                        <Link to="/roles">
                        <button className="secondary-btn">Find Donations</button>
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

            {/* About Section */}
            <section className="about" id="about">
                <p className="section-label">ABOUT CARECONNECT</p>
                <h2>Connecting Kindness with Need</h2>
                <p>
                    We believe that useful resources should never go to waste.
                    CareConnect makes it easier for individuals and organizations
                    to donate and receive essential resources through one platform.
                </p>
            </section>

            {/* Categories Section */}
            <section className="categories" id="categories">
                <p className="section-label">WHAT CAN YOU DONATE?</p>
                <h2>Every Donation Matters</h2>
                <p className="section-description">
                    Explore different ways to make someone's life better.
                </p>

                <div className="category-grid">
                    {categories.map((category, index) => (
                        <div className="category-card" key={index}>
                            <div className="category-icon">
                                {category.icon}
                            </div>

                            <h3>{category.title}</h3>
                            <p>{category.description}</p>
                        </div>
                    ))}
                </div>
            </section>

            {/* How It Works */}
            <section className="how-it-works" id="how-it-works">
                <p className="section-label">SIMPLE PROCESS</p>
                <h2>How CareConnect Works</h2>

                <div className="steps">
                    <div className="step">
                        <span>01</span>
                        <h3>Create an Account</h3>
                        <p>Register as a donor or receiver.</p>
                    </div>

                    <div className="step">
                        <span>02</span>
                        <h3>Connect</h3>
                        <p>Donate resources or find what you need.</p>
                    </div>

                    <div className="step">
                        <span>03</span>
                        <h3>Make an Impact</h3>
                        <p>Connect with people and make a difference.</p>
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
