import cron from "node-cron";
import { eligibleDestinations, fetchCensusDestinations } from "./destinationInventory";
import { storage } from "./storage";
import { generateCityContent } from "./openai";
import { notifyCityOfTheDay, notifyEveningReminder } from "./push";

const log = (message: string) => {
  console.log(message);
};

// US cities only — all 50 states represented
const WORLD_CITIES: { name: string; country: string }[] = [
  // Northeast
  { name: "New York City", country: "New York, USA" },
  { name: "Brooklyn", country: "New York, USA" },
  { name: "Buffalo", country: "New York, USA" },
  { name: "Albany", country: "New York, USA" },
  { name: "Saratoga Springs", country: "New York, USA" },
  { name: "Boston", country: "Massachusetts, USA" },
  { name: "Cambridge", country: "Massachusetts, USA" },
  { name: "Salem", country: "Massachusetts, USA" },
  { name: "Provincetown", country: "Massachusetts, USA" },
  { name: "Philadelphia", country: "Pennsylvania, USA" },
  { name: "Pittsburgh", country: "Pennsylvania, USA" },
  { name: "Lancaster", country: "Pennsylvania, USA" },
  { name: "Baltimore", country: "Maryland, USA" },
  { name: "Annapolis", country: "Maryland, USA" },
  { name: "Washington DC", country: "Washington DC, USA" },
  { name: "Providence", country: "Rhode Island, USA" },
  { name: "Newport", country: "Rhode Island, USA" },
  { name: "Hartford", country: "Connecticut, USA" },
  { name: "New Haven", country: "Connecticut, USA" },
  { name: "Portland", country: "Maine, USA" },
  { name: "Bar Harbor", country: "Maine, USA" },
  { name: "Burlington", country: "Vermont, USA" },
  { name: "Stowe", country: "Vermont, USA" },
  { name: "Concord", country: "New Hampshire, USA" },
  { name: "Portsmouth", country: "New Hampshire, USA" },
  { name: "Manchester", country: "New Hampshire, USA" },
  // Southeast
  { name: "Miami", country: "Florida, USA" },
  { name: "Orlando", country: "Florida, USA" },
  { name: "Tampa", country: "Florida, USA" },
  { name: "Jacksonville", country: "Florida, USA" },
  { name: "Key West", country: "Florida, USA" },
  { name: "St. Augustine", country: "Florida, USA" },
  { name: "Sarasota", country: "Florida, USA" },
  { name: "Pensacola", country: "Florida, USA" },
  { name: "Fort Lauderdale", country: "Florida, USA" },
  { name: "Atlanta", country: "Georgia, USA" },
  { name: "Savannah", country: "Georgia, USA" },
  { name: "Athens", country: "Georgia, USA" },
  { name: "Charlotte", country: "North Carolina, USA" },
  { name: "Asheville", country: "North Carolina, USA" },
  { name: "Raleigh", country: "North Carolina, USA" },
  { name: "Durham", country: "North Carolina, USA" },
  { name: "Outer Banks", country: "North Carolina, USA" },
  { name: "Charleston", country: "South Carolina, USA" },
  { name: "Myrtle Beach", country: "South Carolina, USA" },
  { name: "Columbia", country: "South Carolina, USA" },
  { name: "New Orleans", country: "Louisiana, USA" },
  { name: "Baton Rouge", country: "Louisiana, USA" },
  { name: "Nashville", country: "Tennessee, USA" },
  { name: "Memphis", country: "Tennessee, USA" },
  { name: "Knoxville", country: "Tennessee, USA" },
  { name: "Chattanooga", country: "Tennessee, USA" },
  { name: "Birmingham", country: "Alabama, USA" },
  { name: "Mobile", country: "Alabama, USA" },
  { name: "Montgomery", country: "Alabama, USA" },
  { name: "Jackson", country: "Mississippi, USA" },
  { name: "Oxford", country: "Mississippi, USA" },
  { name: "Richmond", country: "Virginia, USA" },
  { name: "Virginia Beach", country: "Virginia, USA" },
  { name: "Norfolk", country: "Virginia, USA" },
  { name: "Charlottesville", country: "Virginia, USA" },
  { name: "Shenandoah Valley", country: "Virginia, USA" },
  { name: "Charleston", country: "West Virginia, USA" },
  { name: "Harpers Ferry", country: "West Virginia, USA" },
  { name: "Lexington", country: "Kentucky, USA" },
  { name: "Louisville", country: "Kentucky, USA" },
  { name: "Wilmington", country: "Delaware, USA" },
  // Midwest
  { name: "Chicago", country: "Illinois, USA" },
  { name: "Springfield", country: "Illinois, USA" },
  { name: "Galena", country: "Illinois, USA" },
  { name: "Detroit", country: "Michigan, USA" },
  { name: "Ann Arbor", country: "Michigan, USA" },
  { name: "Traverse City", country: "Michigan, USA" },
  { name: "Mackinac Island", country: "Michigan, USA" },
  { name: "Grand Rapids", country: "Michigan, USA" },
  { name: "Minneapolis", country: "Minnesota, USA" },
  { name: "Duluth", country: "Minnesota, USA" },
  { name: "St. Paul", country: "Minnesota, USA" },
  { name: "Cleveland", country: "Ohio, USA" },
  { name: "Columbus", country: "Ohio, USA" },
  { name: "Cincinnati", country: "Ohio, USA" },
  { name: "Indianapolis", country: "Indiana, USA" },
  { name: "Bloomington", country: "Indiana, USA" },
  { name: "Milwaukee", country: "Wisconsin, USA" },
  { name: "Madison", country: "Wisconsin, USA" },
  { name: "Door County", country: "Wisconsin, USA" },
  { name: "Kansas City", country: "Missouri, USA" },
  { name: "St. Louis", country: "Missouri, USA" },
  { name: "Branson", country: "Missouri, USA" },
  { name: "Omaha", country: "Nebraska, USA" },
  { name: "Lincoln", country: "Nebraska, USA" },
  { name: "Des Moines", country: "Iowa, USA" },
  { name: "Iowa City", country: "Iowa, USA" },
  { name: "Sioux Falls", country: "South Dakota, USA" },
  { name: "Rapid City", country: "South Dakota, USA" },
  { name: "Fargo", country: "North Dakota, USA" },
  { name: "Bismarck", country: "North Dakota, USA" },
  { name: "Wichita", country: "Kansas, USA" },
  // Southwest
  { name: "Los Angeles", country: "California, USA" },
  { name: "San Francisco", country: "California, USA" },
  { name: "San Diego", country: "California, USA" },
  { name: "Santa Barbara", country: "California, USA" },
  { name: "Monterey", country: "California, USA" },
  { name: "Napa", country: "California, USA" },
  { name: "Carmel-by-the-Sea", country: "California, USA" },
  { name: "Lake Tahoe", country: "California, USA" },
  { name: "Palm Springs", country: "California, USA" },
  { name: "Sacramento", country: "California, USA" },
  { name: "Las Vegas", country: "Nevada, USA" },
  { name: "Reno", country: "Nevada, USA" },
  { name: "Phoenix", country: "Arizona, USA" },
  { name: "Scottsdale", country: "Arizona, USA" },
  { name: "Sedona", country: "Arizona, USA" },
  { name: "Tucson", country: "Arizona, USA" },
  { name: "Flagstaff", country: "Arizona, USA" },
  { name: "Santa Fe", country: "New Mexico, USA" },
  { name: "Albuquerque", country: "New Mexico, USA" },
  { name: "Taos", country: "New Mexico, USA" },
  { name: "Houston", country: "Texas, USA" },
  { name: "Austin", country: "Texas, USA" },
  { name: "San Antonio", country: "Texas, USA" },
  { name: "Dallas", country: "Texas, USA" },
  { name: "Fort Worth", country: "Texas, USA" },
  { name: "El Paso", country: "Texas, USA" },
  { name: "Marfa", country: "Texas, USA" },
  { name: "Galveston", country: "Texas, USA" },
  // Northwest / Mountain West
  { name: "Seattle", country: "Washington, USA" },
  { name: "Spokane", country: "Washington, USA" },
  { name: "Olympia", country: "Washington, USA" },
  { name: "Port Townsend", country: "Washington, USA" },
  { name: "Portland", country: "Oregon, USA" },
  { name: "Bend", country: "Oregon, USA" },
  { name: "Ashland", country: "Oregon, USA" },
  { name: "Crater Lake", country: "Oregon, USA" },
  { name: "Denver", country: "Colorado, USA" },
  { name: "Boulder", country: "Colorado, USA" },
  { name: "Aspen", country: "Colorado, USA" },
  { name: "Telluride", country: "Colorado, USA" },
  { name: "Colorado Springs", country: "Colorado, USA" },
  { name: "Durango", country: "Colorado, USA" },
  { name: "Boise", country: "Idaho, USA" },
  { name: "Coeur d'Alene", country: "Idaho, USA" },
  { name: "Sun Valley", country: "Idaho, USA" },
  { name: "Salt Lake City", country: "Utah, USA" },
  { name: "Moab", country: "Utah, USA" },
  { name: "Park City", country: "Utah, USA" },
  { name: "St. George", country: "Utah, USA" },
  { name: "Zion National Park area", country: "Utah, USA" },
  { name: "Billings", country: "Montana, USA" },
  { name: "Bozeman", country: "Montana, USA" },
  { name: "Missoula", country: "Montana, USA" },
  { name: "Glacier National Park area", country: "Montana, USA" },
  { name: "Cheyenne", country: "Wyoming, USA" },
  { name: "Jackson", country: "Wyoming, USA" },
  { name: "Laramie", country: "Wyoming, USA" },
  // Alaska & Hawaii
  { name: "Anchorage", country: "Alaska, USA" },
  { name: "Juneau", country: "Alaska, USA" },
  { name: "Fairbanks", country: "Alaska, USA" },
  { name: "Sitka", country: "Alaska, USA" },
  { name: "Ketchikan", country: "Alaska, USA" },
  { name: "Honolulu", country: "Hawaii, USA" },
  { name: "Maui", country: "Hawaii, USA" },
  { name: "Kauai", country: "Hawaii, USA" },
  { name: "Hilo", country: "Hawaii, USA" },
  { name: "Lanai", country: "Hawaii, USA" },
];

const RECOVERY_CITIES: { name: string; country: string }[] = [
  {
    "name": "Huntsville",
    "country": "Alabama, USA"
  },
  {
    "name": "Tuscaloosa",
    "country": "Alabama, USA"
  },
  {
    "name": "Florence",
    "country": "Alabama, USA"
  },
  {
    "name": "Decatur",
    "country": "Alabama, USA"
  },
  {
    "name": "Auburn",
    "country": "Alabama, USA"
  },
  {
    "name": "Homer",
    "country": "Alaska, USA"
  },
  {
    "name": "Seward",
    "country": "Alaska, USA"
  },
  {
    "name": "Kodiak",
    "country": "Alaska, USA"
  },
  {
    "name": "Valdez",
    "country": "Alaska, USA"
  },
  {
    "name": "Palmer",
    "country": "Alaska, USA"
  },
  {
    "name": "Prescott",
    "country": "Arizona, USA"
  },
  {
    "name": "Bisbee",
    "country": "Arizona, USA"
  },
  {
    "name": "Yuma",
    "country": "Arizona, USA"
  },
  {
    "name": "Kingman",
    "country": "Arizona, USA"
  },
  {
    "name": "Lake Havasu City",
    "country": "Arizona, USA"
  },
  {
    "name": "Little Rock",
    "country": "Arkansas, USA"
  },
  {
    "name": "Hot Springs",
    "country": "Arkansas, USA"
  },
  {
    "name": "Fayetteville",
    "country": "Arkansas, USA"
  },
  {
    "name": "Bentonville",
    "country": "Arkansas, USA"
  },
  {
    "name": "Eureka Springs",
    "country": "Arkansas, USA"
  },
  {
    "name": "Fort Smith",
    "country": "Arkansas, USA"
  },
  {
    "name": "Oakland",
    "country": "California, USA"
  },
  {
    "name": "Berkeley",
    "country": "California, USA"
  },
  {
    "name": "Pasadena",
    "country": "California, USA"
  },
  {
    "name": "Long Beach",
    "country": "California, USA"
  },
  {
    "name": "San Jose",
    "country": "California, USA"
  },
  {
    "name": "Santa Cruz",
    "country": "California, USA"
  },
  {
    "name": "San Luis Obispo",
    "country": "California, USA"
  },
  {
    "name": "Ventura",
    "country": "California, USA"
  },
  {
    "name": "Oceanside",
    "country": "California, USA"
  },
  {
    "name": "Riverside",
    "country": "California, USA"
  },
  {
    "name": "Fresno",
    "country": "California, USA"
  },
  {
    "name": "Chico",
    "country": "California, USA"
  },
  {
    "name": "Fort Collins",
    "country": "Colorado, USA"
  },
  {
    "name": "Golden",
    "country": "Colorado, USA"
  },
  {
    "name": "Loveland",
    "country": "Colorado, USA"
  },
  {
    "name": "Pueblo",
    "country": "Colorado, USA"
  },
  {
    "name": "Grand Junction",
    "country": "Colorado, USA"
  },
  {
    "name": "Glenwood Springs",
    "country": "Colorado, USA"
  },
  {
    "name": "Estes Park",
    "country": "Colorado, USA"
  },
  {
    "name": "Mystic",
    "country": "Connecticut, USA"
  },
  {
    "name": "Norwalk",
    "country": "Connecticut, USA"
  },
  {
    "name": "Stamford",
    "country": "Connecticut, USA"
  },
  {
    "name": "New London",
    "country": "Connecticut, USA"
  },
  {
    "name": "Danbury",
    "country": "Connecticut, USA"
  },
  {
    "name": "Dover",
    "country": "Delaware, USA"
  },
  {
    "name": "Lewes",
    "country": "Delaware, USA"
  },
  {
    "name": "Rehoboth Beach",
    "country": "Delaware, USA"
  },
  {
    "name": "Newark",
    "country": "Delaware, USA"
  },
  {
    "name": "St. Petersburg",
    "country": "Florida, USA"
  },
  {
    "name": "Naples",
    "country": "Florida, USA"
  },
  {
    "name": "Gainesville",
    "country": "Florida, USA"
  },
  {
    "name": "Tallahassee",
    "country": "Florida, USA"
  },
  {
    "name": "Fort Myers",
    "country": "Florida, USA"
  },
  {
    "name": "Boca Raton",
    "country": "Florida, USA"
  },
  {
    "name": "Delray Beach",
    "country": "Florida, USA"
  },
  {
    "name": "Palm Beach",
    "country": "Florida, USA"
  },
  {
    "name": "Winter Park",
    "country": "Florida, USA"
  },
  {
    "name": "Ocala",
    "country": "Florida, USA"
  },
  {
    "name": "Augusta",
    "country": "Georgia, USA"
  },
  {
    "name": "Macon",
    "country": "Georgia, USA"
  },
  {
    "name": "Columbus",
    "country": "Georgia, USA"
  },
  {
    "name": "Dahlonega",
    "country": "Georgia, USA"
  },
  {
    "name": "Blue Ridge",
    "country": "Georgia, USA"
  },
  {
    "name": "Rome",
    "country": "Georgia, USA"
  },
  {
    "name": "Kailua",
    "country": "Hawaii, USA"
  },
  {
    "name": "Kailua-Kona",
    "country": "Hawaii, USA"
  },
  {
    "name": "Kihei",
    "country": "Hawaii, USA"
  },
  {
    "name": "Wailuku",
    "country": "Hawaii, USA"
  },
  {
    "name": "Kapaa",
    "country": "Hawaii, USA"
  },
  {
    "name": "Idaho Falls",
    "country": "Idaho, USA"
  },
  {
    "name": "Pocatello",
    "country": "Idaho, USA"
  },
  {
    "name": "Sandpoint",
    "country": "Idaho, USA"
  },
  {
    "name": "Twin Falls",
    "country": "Idaho, USA"
  },
  {
    "name": "McCall",
    "country": "Idaho, USA"
  },
  {
    "name": "Peoria",
    "country": "Illinois, USA"
  },
  {
    "name": "Rockford",
    "country": "Illinois, USA"
  },
  {
    "name": "Evanston",
    "country": "Illinois, USA"
  },
  {
    "name": "Champaign",
    "country": "Illinois, USA"
  },
  {
    "name": "Bloomington",
    "country": "Illinois, USA"
  },
  {
    "name": "Naperville",
    "country": "Illinois, USA"
  },
  {
    "name": "Fort Wayne",
    "country": "Indiana, USA"
  },
  {
    "name": "South Bend",
    "country": "Indiana, USA"
  },
  {
    "name": "Lafayette",
    "country": "Indiana, USA"
  },
  {
    "name": "Evansville",
    "country": "Indiana, USA"
  },
  {
    "name": "Madison",
    "country": "Indiana, USA"
  },
  {
    "name": "Columbus",
    "country": "Indiana, USA"
  },
  {
    "name": "Dubuque",
    "country": "Iowa, USA"
  },
  {
    "name": "Cedar Rapids",
    "country": "Iowa, USA"
  },
  {
    "name": "Davenport",
    "country": "Iowa, USA"
  },
  {
    "name": "Ames",
    "country": "Iowa, USA"
  },
  {
    "name": "Decorah",
    "country": "Iowa, USA"
  },
  {
    "name": "Lawrence",
    "country": "Kansas, USA"
  },
  {
    "name": "Topeka",
    "country": "Kansas, USA"
  },
  {
    "name": "Manhattan",
    "country": "Kansas, USA"
  },
  {
    "name": "Dodge City",
    "country": "Kansas, USA"
  },
  {
    "name": "Hutchinson",
    "country": "Kansas, USA"
  },
  {
    "name": "Bowling Green",
    "country": "Kentucky, USA"
  },
  {
    "name": "Paducah",
    "country": "Kentucky, USA"
  },
  {
    "name": "Berea",
    "country": "Kentucky, USA"
  },
  {
    "name": "Frankfort",
    "country": "Kentucky, USA"
  },
  {
    "name": "Covington",
    "country": "Kentucky, USA"
  },
  {
    "name": "Lafayette",
    "country": "Louisiana, USA"
  },
  {
    "name": "Shreveport",
    "country": "Louisiana, USA"
  },
  {
    "name": "Natchitoches",
    "country": "Louisiana, USA"
  },
  {
    "name": "Lake Charles",
    "country": "Louisiana, USA"
  },
  {
    "name": "Houma",
    "country": "Louisiana, USA"
  },
  {
    "name": "Bangor",
    "country": "Maine, USA"
  },
  {
    "name": "Rockland",
    "country": "Maine, USA"
  },
  {
    "name": "Camden",
    "country": "Maine, USA"
  },
  {
    "name": "Bath",
    "country": "Maine, USA"
  },
  {
    "name": "Kennebunkport",
    "country": "Maine, USA"
  },
  {
    "name": "Augusta",
    "country": "Maine, USA"
  },
  {
    "name": "Cumberland",
    "country": "Maryland, USA"
  },
  {
    "name": "Frederick",
    "country": "Maryland, USA"
  },
  {
    "name": "Hagerstown",
    "country": "Maryland, USA"
  },
  {
    "name": "Ocean City",
    "country": "Maryland, USA"
  },
  {
    "name": "Easton",
    "country": "Maryland, USA"
  },
  {
    "name": "St. Michaels",
    "country": "Maryland, USA"
  },
  {
    "name": "Havre de Grace",
    "country": "Maryland, USA"
  },
  {
    "name": "Worcester",
    "country": "Massachusetts, USA"
  },
  {
    "name": "Lowell",
    "country": "Massachusetts, USA"
  },
  {
    "name": "Gloucester",
    "country": "Massachusetts, USA"
  },
  {
    "name": "Plymouth",
    "country": "Massachusetts, USA"
  },
  {
    "name": "Northampton",
    "country": "Massachusetts, USA"
  },
  {
    "name": "New Bedford",
    "country": "Massachusetts, USA"
  },
  {
    "name": "Stockbridge",
    "country": "Massachusetts, USA"
  },
  {
    "name": "Lansing",
    "country": "Michigan, USA"
  },
  {
    "name": "Kalamazoo",
    "country": "Michigan, USA"
  },
  {
    "name": "Holland",
    "country": "Michigan, USA"
  },
  {
    "name": "Marquette",
    "country": "Michigan, USA"
  },
  {
    "name": "Petoskey",
    "country": "Michigan, USA"
  },
  {
    "name": "Saugatuck",
    "country": "Michigan, USA"
  },
  {
    "name": "Bay City",
    "country": "Michigan, USA"
  },
  {
    "name": "Rochester",
    "country": "Minnesota, USA"
  },
  {
    "name": "Stillwater",
    "country": "Minnesota, USA"
  },
  {
    "name": "Winona",
    "country": "Minnesota, USA"
  },
  {
    "name": "Grand Marais",
    "country": "Minnesota, USA"
  },
  {
    "name": "Bemidji",
    "country": "Minnesota, USA"
  },
  {
    "name": "Natchez",
    "country": "Mississippi, USA"
  },
  {
    "name": "Biloxi",
    "country": "Mississippi, USA"
  },
  {
    "name": "Gulfport",
    "country": "Mississippi, USA"
  },
  {
    "name": "Tupelo",
    "country": "Mississippi, USA"
  },
  {
    "name": "Vicksburg",
    "country": "Mississippi, USA"
  },
  {
    "name": "Hattiesburg",
    "country": "Mississippi, USA"
  },
  {
    "name": "Columbia",
    "country": "Missouri, USA"
  },
  {
    "name": "Springfield",
    "country": "Missouri, USA"
  },
  {
    "name": "Hannibal",
    "country": "Missouri, USA"
  },
  {
    "name": "Jefferson City",
    "country": "Missouri, USA"
  },
  {
    "name": "Cape Girardeau",
    "country": "Missouri, USA"
  },
  {
    "name": "Helena",
    "country": "Montana, USA"
  },
  {
    "name": "Great Falls",
    "country": "Montana, USA"
  },
  {
    "name": "Whitefish",
    "country": "Montana, USA"
  },
  {
    "name": "Kalispell",
    "country": "Montana, USA"
  },
  {
    "name": "Livingston",
    "country": "Montana, USA"
  },
  {
    "name": "Grand Island",
    "country": "Nebraska, USA"
  },
  {
    "name": "Kearney",
    "country": "Nebraska, USA"
  },
  {
    "name": "Scottsbluff",
    "country": "Nebraska, USA"
  },
  {
    "name": "Nebraska City",
    "country": "Nebraska, USA"
  },
  {
    "name": "Carson City",
    "country": "Nevada, USA"
  },
  {
    "name": "Virginia City",
    "country": "Nevada, USA"
  },
  {
    "name": "Elko",
    "country": "Nevada, USA"
  },
  {
    "name": "Boulder City",
    "country": "Nevada, USA"
  },
  {
    "name": "Mesquite",
    "country": "Nevada, USA"
  },
  {
    "name": "Keene",
    "country": "New Hampshire, USA"
  },
  {
    "name": "Hanover",
    "country": "New Hampshire, USA"
  },
  {
    "name": "Littleton",
    "country": "New Hampshire, USA"
  },
  {
    "name": "Laconia",
    "country": "New Hampshire, USA"
  },
  {
    "name": "North Conway",
    "country": "New Hampshire, USA"
  },
  {
    "name": "Cape May",
    "country": "New Jersey, USA"
  },
  {
    "name": "Princeton",
    "country": "New Jersey, USA"
  },
  {
    "name": "Jersey City",
    "country": "New Jersey, USA"
  },
  {
    "name": "Hoboken",
    "country": "New Jersey, USA"
  },
  {
    "name": "Atlantic City",
    "country": "New Jersey, USA"
  },
  {
    "name": "Asbury Park",
    "country": "New Jersey, USA"
  },
  {
    "name": "New Brunswick",
    "country": "New Jersey, USA"
  },
  {
    "name": "Las Cruces",
    "country": "New Mexico, USA"
  },
  {
    "name": "Silver City",
    "country": "New Mexico, USA"
  },
  {
    "name": "Roswell",
    "country": "New Mexico, USA"
  },
  {
    "name": "Farmington",
    "country": "New Mexico, USA"
  },
  {
    "name": "Ruidoso",
    "country": "New Mexico, USA"
  },
  {
    "name": "Truth or Consequences",
    "country": "New Mexico, USA"
  },
  {
    "name": "Rochester",
    "country": "New York, USA"
  },
  {
    "name": "Syracuse",
    "country": "New York, USA"
  },
  {
    "name": "Ithaca",
    "country": "New York, USA"
  },
  {
    "name": "Kingston",
    "country": "New York, USA"
  },
  {
    "name": "Hudson",
    "country": "New York, USA"
  },
  {
    "name": "Lake Placid",
    "country": "New York, USA"
  },
  {
    "name": "Schenectady",
    "country": "New York, USA"
  },
  {
    "name": "Cooperstown",
    "country": "New York, USA"
  },
  {
    "name": "Wilmington",
    "country": "North Carolina, USA"
  },
  {
    "name": "Boone",
    "country": "North Carolina, USA"
  },
  {
    "name": "Winston-Salem",
    "country": "North Carolina, USA"
  },
  {
    "name": "Greensboro",
    "country": "North Carolina, USA"
  },
  {
    "name": "New Bern",
    "country": "North Carolina, USA"
  },
  {
    "name": "Brevard",
    "country": "North Carolina, USA"
  },
  {
    "name": "Hendersonville",
    "country": "North Carolina, USA"
  },
  {
    "name": "Grand Forks",
    "country": "North Dakota, USA"
  },
  {
    "name": "Minot",
    "country": "North Dakota, USA"
  },
  {
    "name": "Medora",
    "country": "North Dakota, USA"
  },
  {
    "name": "Dickinson",
    "country": "North Dakota, USA"
  },
  {
    "name": "Jamestown",
    "country": "North Dakota, USA"
  },
  {
    "name": "Dayton",
    "country": "Ohio, USA"
  },
  {
    "name": "Toledo",
    "country": "Ohio, USA"
  },
  {
    "name": "Akron",
    "country": "Ohio, USA"
  },
  {
    "name": "Athens",
    "country": "Ohio, USA"
  },
  {
    "name": "Sandusky",
    "country": "Ohio, USA"
  },
  {
    "name": "Marietta",
    "country": "Ohio, USA"
  },
  {
    "name": "Oklahoma City",
    "country": "Oklahoma, USA"
  },
  {
    "name": "Tulsa",
    "country": "Oklahoma, USA"
  },
  {
    "name": "Norman",
    "country": "Oklahoma, USA"
  },
  {
    "name": "Stillwater",
    "country": "Oklahoma, USA"
  },
  {
    "name": "Bartlesville",
    "country": "Oklahoma, USA"
  },
  {
    "name": "Medicine Park",
    "country": "Oklahoma, USA"
  },
  {
    "name": "Eugene",
    "country": "Oregon, USA"
  },
  {
    "name": "Salem",
    "country": "Oregon, USA"
  },
  {
    "name": "Astoria",
    "country": "Oregon, USA"
  },
  {
    "name": "Newport",
    "country": "Oregon, USA"
  },
  {
    "name": "Hood River",
    "country": "Oregon, USA"
  },
  {
    "name": "Corvallis",
    "country": "Oregon, USA"
  },
  {
    "name": "Baker City",
    "country": "Oregon, USA"
  },
  {
    "name": "Erie",
    "country": "Pennsylvania, USA"
  },
  {
    "name": "Harrisburg",
    "country": "Pennsylvania, USA"
  },
  {
    "name": "Gettysburg",
    "country": "Pennsylvania, USA"
  },
  {
    "name": "Bethlehem",
    "country": "Pennsylvania, USA"
  },
  {
    "name": "Scranton",
    "country": "Pennsylvania, USA"
  },
  {
    "name": "Jim Thorpe",
    "country": "Pennsylvania, USA"
  },
  {
    "name": "State College",
    "country": "Pennsylvania, USA"
  },
  {
    "name": "Bristol",
    "country": "Rhode Island, USA"
  },
  {
    "name": "Westerly",
    "country": "Rhode Island, USA"
  },
  {
    "name": "Pawtucket",
    "country": "Rhode Island, USA"
  },
  {
    "name": "Warwick",
    "country": "Rhode Island, USA"
  },
  {
    "name": "Greenville",
    "country": "South Carolina, USA"
  },
  {
    "name": "Beaufort",
    "country": "South Carolina, USA"
  },
  {
    "name": "Aiken",
    "country": "South Carolina, USA"
  },
  {
    "name": "Spartanburg",
    "country": "South Carolina, USA"
  },
  {
    "name": "Georgetown",
    "country": "South Carolina, USA"
  },
  {
    "name": "Deadwood",
    "country": "South Dakota, USA"
  },
  {
    "name": "Custer",
    "country": "South Dakota, USA"
  },
  {
    "name": "Pierre",
    "country": "South Dakota, USA"
  },
  {
    "name": "Brookings",
    "country": "South Dakota, USA"
  },
  {
    "name": "Spearfish",
    "country": "South Dakota, USA"
  },
  {
    "name": "Franklin",
    "country": "Tennessee, USA"
  },
  {
    "name": "Gatlinburg",
    "country": "Tennessee, USA"
  },
  {
    "name": "Johnson City",
    "country": "Tennessee, USA"
  },
  {
    "name": "Clarksville",
    "country": "Tennessee, USA"
  },
  {
    "name": "Bristol",
    "country": "Tennessee, USA"
  },
  {
    "name": "Amarillo",
    "country": "Texas, USA"
  },
  {
    "name": "Lubbock",
    "country": "Texas, USA"
  },
  {
    "name": "Waco",
    "country": "Texas, USA"
  },
  {
    "name": "Corpus Christi",
    "country": "Texas, USA"
  },
  {
    "name": "Fredericksburg",
    "country": "Texas, USA"
  },
  {
    "name": "San Marcos",
    "country": "Texas, USA"
  },
  {
    "name": "Denton",
    "country": "Texas, USA"
  },
  {
    "name": "Tyler",
    "country": "Texas, USA"
  },
  {
    "name": "New Braunfels",
    "country": "Texas, USA"
  },
  {
    "name": "Provo",
    "country": "Utah, USA"
  },
  {
    "name": "Ogden",
    "country": "Utah, USA"
  },
  {
    "name": "Logan",
    "country": "Utah, USA"
  },
  {
    "name": "Cedar City",
    "country": "Utah, USA"
  },
  {
    "name": "Kanab",
    "country": "Utah, USA"
  },
  {
    "name": "Heber City",
    "country": "Utah, USA"
  },
  {
    "name": "Montpelier",
    "country": "Vermont, USA"
  },
  {
    "name": "Woodstock",
    "country": "Vermont, USA"
  },
  {
    "name": "Brattleboro",
    "country": "Vermont, USA"
  },
  {
    "name": "Middlebury",
    "country": "Vermont, USA"
  },
  {
    "name": "Bennington",
    "country": "Vermont, USA"
  },
  {
    "name": "Alexandria",
    "country": "Virginia, USA"
  },
  {
    "name": "Williamsburg",
    "country": "Virginia, USA"
  },
  {
    "name": "Roanoke",
    "country": "Virginia, USA"
  },
  {
    "name": "Fredericksburg",
    "country": "Virginia, USA"
  },
  {
    "name": "Staunton",
    "country": "Virginia, USA"
  },
  {
    "name": "Lynchburg",
    "country": "Virginia, USA"
  },
  {
    "name": "Winchester",
    "country": "Virginia, USA"
  },
  {
    "name": "Tacoma",
    "country": "Washington, USA"
  },
  {
    "name": "Bellingham",
    "country": "Washington, USA"
  },
  {
    "name": "Walla Walla",
    "country": "Washington, USA"
  },
  {
    "name": "Leavenworth",
    "country": "Washington, USA"
  },
  {
    "name": "Port Angeles",
    "country": "Washington, USA"
  },
  {
    "name": "Yakima",
    "country": "Washington, USA"
  },
  {
    "name": "Morgantown",
    "country": "West Virginia, USA"
  },
  {
    "name": "Wheeling",
    "country": "West Virginia, USA"
  },
  {
    "name": "Lewisburg",
    "country": "West Virginia, USA"
  },
  {
    "name": "Fayetteville",
    "country": "West Virginia, USA"
  },
  {
    "name": "Huntington",
    "country": "West Virginia, USA"
  },
  {
    "name": "Green Bay",
    "country": "Wisconsin, USA"
  },
  {
    "name": "La Crosse",
    "country": "Wisconsin, USA"
  },
  {
    "name": "Eau Claire",
    "country": "Wisconsin, USA"
  },
  {
    "name": "Bayfield",
    "country": "Wisconsin, USA"
  },
  {
    "name": "Sheboygan",
    "country": "Wisconsin, USA"
  },
  {
    "name": "Sturgeon Bay",
    "country": "Wisconsin, USA"
  },
  {
    "name": "Cody",
    "country": "Wyoming, USA"
  },
  {
    "name": "Sheridan",
    "country": "Wyoming, USA"
  },
  {
    "name": "Casper",
    "country": "Wyoming, USA"
  },
  {
    "name": "Lander",
    "country": "Wyoming, USA"
  },
  {
    "name": "Thermopolis",
    "country": "Wyoming, USA"
  }
];

async function getNextCityToGenerate(): Promise<{ name: string; country: string } | null> {
  const existingCities = await storage.getAllCities();
  const local = [...WORLD_CITIES, ...RECOVERY_CITIES];
  let available = eligibleDestinations(local, existingCities);
  log(`[Scheduler] Inventory: ${available.length} eligible local destinations`);
  if (available.length < 30) {
    log("[Scheduler] WARNING: city inventory below 30");
    const key = process.env.CENSUS_API_KEY?.trim();
    if (key) {
      try {
        const census = await fetchCensusDestinations(key);
        available = eligibleDestinations([...local, ...census], existingCities);
        log(`[Scheduler] Replenished inventory: ${available.length} eligible destinations`);
      } catch {
        log("[Scheduler] WARNING: Census replenishment unavailable; using local inventory");
      }
    } else {
      log("[Scheduler] WARNING: CENSUS_API_KEY not configured; using local inventory");
    }
  }
  if (available.length === 0) return null;
  return available[Math.floor(Math.random() * available.length)];
}

// Get today's date string in Eastern time (handles EST/EDT automatically)
function getTodayEastern(): string {
  return new Date().toLocaleDateString("en-CA", { timeZone: "America/New_York" });
}

// Get tomorrow's date based on Eastern time (not UTC), so 8pm Eastern on the 22nd → March 23, not 24
function getTomorrowEastern(): Date {
  const todayEastern = getTodayEastern(); // e.g. "2026-03-22"
  const [year, month, day] = todayEastern.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day + 1, 0, 0, 0, 0));
}

export async function generateTomorrowsDraft(force = false): Promise<{
  generated: boolean;
  cityName?: string;
  cityId?: string;
  publishDate?: string;
  status?: string;
  skippedReason?: string;
}> {
  try {
    const tomorrow = getTomorrowEastern();
    const tomorrowStr = tomorrow.toISOString().split('T')[0];

    log(`[Scheduler] Auto-generate: checking if ${tomorrowStr} already has a city...`);

    // Check if tomorrow already has a scheduled city (draft or published)
    const existing = await storage.getCityByScheduledDate(tomorrowStr);
    if (existing) {
      // In force mode, delete the existing draft if it has no content (orphaned)
      if (force && !existing.isPublished) {
        const existingContent = await storage.getCityContent(existing.id);
        if (existingContent.length === 0) {
          log(`[Scheduler] Auto-generate: force=true — deleting orphaned draft "${existing.name}" (no content)`);
          await storage.deleteCity(existing.id);
        } else {
          log(`[Scheduler] Auto-generate: force=true but "${existing.name}" has content — skipping`);
          return {
            generated: false,
            cityName: `${existing.name}, ${existing.country}`,
            cityId: existing.id,
            publishDate: tomorrowStr,
            status: existing.status,
            skippedReason: `"${existing.name}" is already scheduled for ${tomorrowStr} and has content. Delete it first to regenerate.`,
          };
        }
      } else {
        log(`[Scheduler] Auto-generate: ${tomorrowStr} already has "${existing.name}" — skipping`);
        return {
          generated: false,
          cityName: `${existing.name}, ${existing.country}`,
          cityId: existing.id,
          publishDate: tomorrowStr,
          status: existing.status,
          skippedReason: `"${existing.name}" is already scheduled for ${tomorrowStr}.`,
        };
      }
    }

    // Pick the next city
    const cityToGenerate = await getNextCityToGenerate();
    if (!cityToGenerate) {
      log("[Scheduler] Auto-generate: All cities in the pool have been generated");
      return {
        generated: false,
        publishDate: tomorrowStr,
        status: "none-available",
        skippedReason: "All cities in the pool have already been generated.",
      };
    }

    const stateOrRegion = cityToGenerate.country;
    log(`[Scheduler] Auto-generate: Generating ${cityToGenerate.name}, ${stateOrRegion} for ${tomorrowStr}`);

    // Generate content via OpenAI
    const generatedContent = await generateCityContent(cityToGenerate.name, stateOrRegion);

    // Create the draft city with scheduledDate = tomorrow
    const city = await storage.createCity({
      name: cityToGenerate.name,
      country: stateOrRegion,
      isPublished: false,
      status: "draft",
      // DB requires published_date non-null; drafts still remain hidden via isPublished=false.
      publishedDate: tomorrow,
      scheduledDate: tomorrow,
      sampleItinerary: null,
      highlights: (generatedContent.highlights || null) as any,
    });

    // Create all content cards — if this fails, delete the orphaned city to keep DB consistent
    try {
      const cardTypes = ["morning", "afternoon", "evening", "bonus", "luxury", "wildlife"] as const;
      const contentCards = cardTypes.map(type => ({
        cityId: city.id,
        cardType: type,
        title: generatedContent[type].title,
        content: generatedContent[type].content,
      }));
      await Promise.all(contentCards.map(card => storage.createCityContent(card)));
    } catch (contentErr) {
      log(`[Scheduler] Auto-generate: Content card creation failed for ${city.id} — cleaning up orphaned city`);
      await storage.deleteCity(city.id).catch(() => { });
      throw contentErr;
    }

    log(`[Scheduler] Auto-generate: Draft created — ${cityToGenerate.name} scheduled for ${tomorrowStr} (id: ${city.id})`);
    return {
      generated: true,
      cityName: `${cityToGenerate.name}, ${stateOrRegion}`,
      cityId: city.id,
      publishDate: tomorrowStr,
      status: city.status,
    };
  } catch (error) {
    log(`[Scheduler] Auto-generate ERROR: ${(error as Error).message}`);
    throw error;
  }
}

export async function autoApproveTodaysDrafts(): Promise<{
  approvedCount: number;
  approvedCities: Array<{ cityId: string; publishDate: string | null; status: string }>;
}> {
  try {
    const todayEST = getTodayEastern();
    log(`[Scheduler] Auto-approve: checking for drafts scheduled for ${todayEST} (Eastern)...`);

    const drafts = await storage.getDraftCities();
    let approved = 0;
    const approvedCities: Array<{ cityId: string; publishDate: string | null; status: string }> = [];

    for (const draft of drafts) {
      if (!draft.scheduledDate) continue;

      const scheduledStr = new Date(draft.scheduledDate).toISOString().split('T')[0];
      if (scheduledStr === todayEST) {
        log(`[Scheduler] Auto-approve: approving "${draft.name}" (${draft.id})`);
        const approvedCity = await storage.approveDraft(draft.id);
        approved++;
        approvedCities.push({
          cityId: approvedCity.id,
          publishDate: approvedCity.publishedDate ? new Date(approvedCity.publishedDate).toISOString().split("T")[0] : null,
          status: approvedCity.status,
        });
        // Notify all subscribers that today's city is live
        notifyCityOfTheDay(draft.name, draft.country).catch(err =>
          log(`[Scheduler] Push notify error: ${err.message}`)
        );
      }
    }

    if (approved === 0) {
      log(`[Scheduler] Auto-approve: no drafts found for today (${todayEST})`);
    } else {
      log(`[Scheduler] Auto-approve: approved ${approved} city(ies) for today`);
    }

    return { approvedCount: approved, approvedCities };
  } catch (error) {
    log(`[Scheduler] Auto-approve ERROR: ${(error as Error).message}`);
    throw error;
  }
}

// Returns the current hour (0-23) in Eastern time
function getCurrentHourEastern(): number {
  const easternTime = new Date().toLocaleString("en-US", { timeZone: "America/New_York", hour: "numeric", hour12: false });
  return parseInt(easternTime, 10);
}

// On startup, catch up on any jobs missed due to a server restart or deployment
async function runCatchUpChecks() {
  const hourEastern = getCurrentHourEastern();
  log(`[Scheduler] Startup catch-up — current Eastern hour: ${hourEastern}`);

  // Past 9am? Make sure today's draft has been auto-approved if not manually approved
  if (hourEastern >= 9) {
    log("[Scheduler] Catch-up: running auto-approve check...");
    await autoApproveTodaysDrafts();
  }

  // Past 3pm? Make sure tomorrow's draft has been generated
  if (hourEastern >= 15) {
    log("[Scheduler] Catch-up: running draft generation check...");
    await generateTomorrowsDraft();
  }
}

export function startScheduler() {
  // Generate tomorrow's draft daily at 3pm Eastern (handles EST/EDT automatically)
  cron.schedule("0 15 * * *", generateTomorrowsDraft, { timezone: "America/New_York" });

  // Auto-approve today's drafts + notify subscribers at midnight Eastern
  cron.schedule("0 0 * * *", autoApproveTodaysDrafts, { timezone: "America/New_York" });

  // Evening reminder at 7pm Eastern for anyone who hasn't visited yet
  cron.schedule("0 19 * * *", () => {
    notifyEveningReminder().catch(err => log(`[Scheduler] Evening reminder error: ${err.message}`));
  }, { timezone: "America/New_York" });

  log("[Scheduler] Started — daily draft generation at 3pm Eastern, auto-approve at midnight Eastern, evening reminder at 7pm Eastern");

  // Run catch-up immediately so missed jobs recover after restarts/deployments
  runCatchUpChecks().catch(err => log(`[Scheduler] Catch-up ERROR: ${(err as Error).message}`));
}
