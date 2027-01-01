import React from "react";
import { Head } from "@inertiajs/react";
import Navbar from "../../Layouts/Navbar";
import HeroSection from "../Home/HeroSection";
import Amenities from "./Amenities";
import FeatureCards from "./FeatureCards";
import Footer from "../../Layouts/Footer";
import WhyChooseUs from "./WhyChooseUs";

function index() {
    return (
        <>
            <Head>
                <title>The 900 | Luxury Apartments in Koreatown, Los Angeles</title>
                <meta
                    head-key="description"
                    name="description"
                    content="Studio, 1 and 2-bedroom apartments in Koreatown, LA, 505 to 946 sq ft. In-home washer and dryer, rooftop deck, gym. Call 213-900-0900."
                />
            </Head>
            <div className="w-full min-h-screen bg-[#e8e9f0] overflow-x-hidden text-[#1a1f2c]">
                <div className="relative w-full min-h-screen">
                    <Navbar />
                    <HeroSection />
                </div>
                <main id="main-content" className="w-full overflow-x-hidden">
                    <WhyChooseUs />
                    <Amenities />
                    <FeatureCards />
                </main>
                <Footer />
            </div>
        </>
    );
}

export default index;

