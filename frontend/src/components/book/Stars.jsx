import React from "react";
import { Star } from "lucide-react";

/** 별점 표시 (읽기 전용) */
const Stars = ({ rating, size = 14 }) => (
  <span className="stars" aria-label={`5점 만점에 ${rating}점`}>
    {[1, 2, 3, 4, 5].map((i) => (
      <Star key={i} size={size} className={i <= Math.round(rating) ? "star star--on" : "star"} aria-hidden="true" />
    ))}
  </span>
);

export default Stars;
