import React, { useState, useEffect, useRef } from "react";
import { MapContainer, TileLayer, Marker, Popup } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import L from "leaflet";

const GOOGLE_MAPS_API_KEY =
  process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY || "";

let googleMapsPromise = null;

const loadGoogleMaps = () => {
  if (typeof window === "undefined") {
    return Promise.reject(new Error("Browser tidak tersedia"));
  }
  if (window.google?.maps) return Promise.resolve(window.google.maps);
  if (!googleMapsPromise) {
    googleMapsPromise = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(
        GOOGLE_MAPS_API_KEY,
      )}&language=id&region=ID`;
      script.async = true;
      script.defer = true;
      script.onload = () => {
        if (window.google?.maps) resolve(window.google.maps);
        else reject(new Error("Google Maps tidak tersedia"));
      };
      script.onerror = () => {
        googleMapsPromise = null;
        reject(new Error("Gagal memuat Google Maps"));
      };
      document.head.appendChild(script);
    });
  }
  return googleMapsPromise;
};

const buildInfoContent = (position, locationLabel) => {
  const div = document.createElement("div");
  if (locationLabel) {
    const strong = document.createElement("strong");
    strong.textContent = "Tag Lokasi:";
    div.appendChild(strong);
    div.appendChild(document.createElement("br"));
    div.appendChild(document.createTextNode(locationLabel));
    div.appendChild(document.createElement("br"));
  }
  div.appendChild(
    document.createTextNode(
      `Latitude: ${position.lat} Longitude: ${position.lng}`,
    ),
  );
  return div;
};

const GoogleMapView = ({
  latitude,
  longitude,
  locationLabel,
  onPositionChange,
  onFail,
}) => {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const markerRef = useRef(null);
  const infoRef = useRef(null);
  const onChangeRef = useRef(onPositionChange);
  onChangeRef.current = onPositionChange;
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    loadGoogleMaps()
      .then((maps) => {
        if (cancelled || !containerRef.current) return;
        const position = { lat: Number(latitude), lng: Number(longitude) };
        const map = new maps.Map(containerRef.current, {
          center: position,
          zoom: 17,
          mapTypeControl: false,
          streetViewControl: false,
          fullscreenControl: true,
        });
        const infoWindow = new maps.InfoWindow();
        const marker = new maps.Marker({
          position,
          map,
          draggable: true,
          title: "Lokasi Rumah",
        });
        mapRef.current = map;
        markerRef.current = marker;
        infoRef.current = infoWindow;

        infoWindow.setContent(buildInfoContent(position, locationLabel));
        infoWindow.open(map, marker);

        marker.addListener("dragend", (e) => {
          const newPosition = { lat: e.latLng.lat(), lng: e.latLng.lng() };
          if (onChangeRef.current) {
            onChangeRef.current(newPosition.lat, newPosition.lng);
          }
        });

        map.addListener("click", (e) => {
          const newPosition = { lat: e.latLng.lat(), lng: e.latLng.lng() };
          marker.setPosition(newPosition);
          if (onChangeRef.current) {
            onChangeRef.current(newPosition.lat, newPosition.lng);
          }
        });

        setReady(true);
      })
      .catch((err) => {
        console.error("Gagal memuat Google Maps:", err);
        if (!cancelled && onFail) onFail();
      });

    return () => {
      cancelled = true;
      const maps = window.google?.maps;
      if (maps && markerRef.current) {
        maps.event.clearInstanceListeners(markerRef.current);
      }
      if (maps && mapRef.current) {
        maps.event.clearInstanceListeners(mapRef.current);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!ready || !mapRef.current || !markerRef.current) return;
    const position = { lat: Number(latitude), lng: Number(longitude) };
    markerRef.current.setPosition(position);
    mapRef.current.panTo(position);
    if (infoRef.current) {
      infoRef.current.setContent(buildInfoContent(position, locationLabel));
      infoRef.current.open(mapRef.current, markerRef.current);
    }
  }, [latitude, longitude, locationLabel, ready]);

  return <div ref={containerRef} className="h-full w-full" />;
};

const DefaultIcon = L.icon({
  iconUrl: "/marker-icon.png",
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
});

const MapComponent = ({
  latitude,
  longitude,
  onPositionChange,
  locationLabel,
}) => {
  const [position, setPosition] = useState([latitude, longitude]);
  const [useGoogle, setUseGoogle] = useState(Boolean(GOOGLE_MAPS_API_KEY));

  useEffect(() => {
    setPosition([latitude, longitude]);
  }, [latitude, longitude]);

  const handleDragEnd = (e) => {
    const marker = e.target;
    const newPosition = marker.getLatLng();
    setPosition([newPosition.lat, newPosition.lng]);

    if (onPositionChange) {
      onPositionChange(newPosition.lat, newPosition.lng);
    }
  };

  if (!latitude || !longitude) return null;

  const frameClass =
    "relative z-0 isolate mt-4 h-[280px] w-full overflow-hidden rounded-lg border-2 border-teal-500 bg-gray-100 shadow-md sm:h-[400px]";

  if (useGoogle) {
    return (
      <div className={frameClass}>
        <GoogleMapView
          latitude={latitude}
          longitude={longitude}
          locationLabel={locationLabel}
          onPositionChange={onPositionChange}
          onFail={() => setUseGoogle(false)}
        />
      </div>
    );
  }

  return (
    <div className={frameClass}>
      <MapContainer
        key={`${latitude}-${longitude}`}
        center={position}
        zoom={17}
        className="h-full w-full"
      >
        <TileLayer
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        />
        <Marker
          position={position}
          icon={DefaultIcon}
          draggable={true}
          eventHandlers={{
            dragend: handleDragEnd,
          }}
        >
          <Popup>
            {locationLabel ? (
              <>
                <strong>Tag Lokasi:</strong>
                <br />
                {locationLabel}
                <br />
              </>
            ) : null}
            Latitude: {position[0]} <br /> Longitude: {position[1]}
          </Popup>
        </Marker>
      </MapContainer>
    </div>
  );
};

export default MapComponent;
