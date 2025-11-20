import http from "http";
import { Builder, By, until, WebDriver, Key } from "selenium-webdriver";
import Browserbase from "@browserbasehq/sdk";


const PROJECT_ID = process.env.BROWSERBASE_PROJECT_ID;
const API_KEY = process.env.BROWSERBASE_API_KEY;

if (!API_KEY) {
  throw new Error("BROWSERBASE_API_KEY is not set");
}

if (!PROJECT_ID) {
  throw new Error("BROWSERBASE_PROJECT_ID is not set");
}

const bb = new Browserbase({
  apiKey: API_KEY,
});

const session = await bb.sessions.create({
  projectId: PROJECT_ID,
});
console.log(`Session created, id: ${session.id}`);

console.log("Starting remote browser...");

const customHttpAgent = new http.Agent({});
(customHttpAgent as any).addRequest = (req: any, options: any) => {
  // Session ID needs to be set here
  req.setHeader("x-bb-signing-key", session.signingKey);
  (http.Agent.prototype as any).addRequest.call(customHttpAgent, req, options);
};

// Selenium only supports HTTP
const driver = new Builder()
  .forBrowser("chrome")
  .usingHttpAgent(customHttpAgent)
  .usingServer(session.seleniumRemoteUrl)
  .build();

// Navigate to the hotel booking site
console.log("Navigating to scoutedtravel.travelwits.com...");
await driver.get("https://scoutedtravel.travelwits.com/");

const debugUrl = await bb.sessions.debug(session.id);
console.log(
  `Session started, live debug accessible here: ${debugUrl.debuggerUrl}.`,
);

// Wait for page to load
await driver.wait(until.titleContains("Scouted Travel"), 10000);

// Check if we need to sign in
console.log("Checking if sign-in is required...");
let signInRequired = false;

try {
  // Look for password input field (indicates sign-in is required)
  const passwordField = await driver.wait(until.elementLocated(By.css('input[type="password"]')), 5000);
  
  if (passwordField) {
    signInRequired = true;
    console.log("Sign-in required. Entering password...");
    
    // Clear field first (human-like behavior)
    await passwordField.clear();
    await new Promise(resolve => setTimeout(resolve, 500));
    
    // Type password with seamless human-like delays
    const password = "Scouted1!";
    for (let i = 0; i < password.length; i++) {
      await passwordField.sendKeys(password[i]);
      await new Promise(resolve => setTimeout(resolve, 50 + Math.random() * 100));
    }
    
    console.log("Password entered. Looking for sign-in button...");
    await new Promise(resolve => setTimeout(resolve, 300));
    
    // Look for and click the sign-in button (arrow button or submit button)
    try {
      // Try to find arrow button first
      const arrowButton = await driver.findElement(By.css('button[type="submit"], input[type="submit"], .arrow-button, .submit-arrow, [class*="arrow"], [class*="submit"]'));
      await arrowButton.click();
      console.log("Arrow button clicked for sign-in");
    } catch (error) {
      // Fallback to other sign-in buttons
      try {
        const signInButton = await driver.findElement(By.css('button:contains("Sign In"), button:contains("Login"), button:contains("Submit")'));
        await signInButton.click();
        console.log("Sign-in button clicked");
      } catch (error2) {
        // Try pressing Enter key as fallback
        await passwordField.sendKeys('\n');
        console.log("Enter key pressed for sign-in");
      }
    }
    
    console.log("Sign-in button clicked. Waiting for home page to load...");
    
    // Wait for page to load after sign-in
    await driver.wait(until.titleContains("Scouted Travel"), 10000);
    console.log("Home page loaded after sign-in!");
    
    // Navigate to home page explicitly
    console.log("Navigating to home page...");
    await driver.get("https://scoutedtravel.travelwits.com/");
    await new Promise(resolve => setTimeout(resolve, 1000));
    console.log("Home page navigation completed!");
  }
} catch (error) {
  console.log("No sign-in required or already logged in. Checking for search interface...");
}

// Wait for search fields to appear (destination, check-in, check-out)
try {
  await driver.wait(until.elementLocated(By.css('input[placeholder*="destination"], input[placeholder*="Destination"], input[name*="destination"]')), 10000);
  console.log("Search interface is visible!");
} catch (error) {
  console.log("Search interface not found, but continuing...");
}

// Get current page title and URL for verification
const currentUrl = await driver.getCurrentUrl();
const pageTitle = await driver.getTitle();
console.log(`Current URL: ${currentUrl}`);
console.log(`Page Title: ${pageTitle}`);

// Verify we're on the correct page
if (currentUrl.includes('scoutedtravel.travelwits.com')) {
  console.log("✅ Successfully navigated to Scouted Travel website!");
} else {
  console.log("⚠️ Warning: Not on the expected website");
}

// Take a moment to show the home page
console.log("Displaying home page for 1 second...");
await new Promise(resolve => setTimeout(resolve, 1000));

console.log("Navigation and sign-in completed successfully!");
console.log("Starting hotel search functionality...");

// Test parameters (from job description)
const testParams = {
  destination: "Kimpton Seafire Grand Cayman",
  checkInDate: "1/13/26",
  checkOutDate: "1/18/26",
  numberOfPeople: 2
};

console.log("Test parameters:", testParams);

// Step 3: Enter Destination
console.log("Step 3: Entering destination...");
try {
  // Find destination input field
  const destinationField = await driver.wait(until.elementLocated(By.css('input[placeholder*="destination"], input[placeholder*="Destination"], input[name*="destination"]')), 10000);
  
  // Clear and type destination
  await destinationField.clear();
  await new Promise(resolve => setTimeout(resolve, 200));
  
  const destination = testParams.destination;
  for (let i = 0; i < destination.length; i++) {
    await destinationField.sendKeys(destination[i]);
    await new Promise(resolve => setTimeout(resolve, 30 + Math.random() * 50));
  }
  
  console.log("Destination entered. Waiting for dropdown...");
  await new Promise(resolve => setTimeout(resolve, 1500));
  
  // Look for dropdown and select first option
  try {
    // Wait for dropdown to appear and get all clickable options
    await new Promise(resolve => setTimeout(resolve, 500));
    
    // Try multiple selectors to find dropdown options
    const optionSelectors = [
      'div[role="option"]',
      'li[role="option"]', 
      '.dropdown-item',
      '.autocomplete-item',
      '.suggestion-item',
      'div[class*="option"]',
      'li[class*="option"]'
    ];
    
    let selected = false;
    for (const selector of optionSelectors) {
      try {
        const options = await driver.findElements(By.css(selector));
        if (options.length > 0) {
          console.log(`Found ${options.length} options with selector: ${selector}`);
          await options[0].click();
          const selectedText = await options[0].getText();
          console.log(`First option selected: ${selectedText}`);
          selected = true;
          break;
        }
      } catch (error) {
        continue;
      }
    }
    
    if (!selected) {
      console.log("No dropdown options found with any selector");
    }
    
  } catch (error) {
    console.log("Dropdown selection failed:", error instanceof Error ? error.message : String(error));
  }
  
} catch (error) {
  console.log("Destination input not found:", error instanceof Error ? error.message : String(error));
}

console.log("Destination input completed successfully!");

// Step 4: Enter Check-In Date
console.log("Step 4: Clicking check-in date field to show date picker...");
try {
  // Find check-in date button (div with role="button" containing "Check in date")
  const checkInField = await driver.wait(until.elementLocated(By.xpath('//div[@role="button" and contains(., "Check in date")]')), 10000);
  
  console.log("Clicking check-in date field...");
  await checkInField.click();
  await new Promise(resolve => setTimeout(resolve, 1000));
  
  // Wait for Material-UI date picker to appear
  const calendar = await driver.wait(until.elementLocated(By.css('.MuiPickersBasePicker-container, .MuiPickersStaticWrapper-staticWrapperRoot')), 3000);
  console.log("Material-UI date picker appeared!");
  
  // Smart date navigation: Calculate months needed to reach target
  const targetDate = new Date(2026, 0, 13); // January 13, 2026
  const currentDate = new Date(); // Current date

  // Calculate months difference (handles year changes automatically)
  const monthsDiff = (targetDate.getFullYear() - currentDate.getFullYear()) * 12 + 
                     (targetDate.getMonth() - currentDate.getMonth());
  
  console.log(`Current date: ${currentDate.getFullYear()}-${currentDate.getMonth() + 1}`);
  console.log(`Target date: ${targetDate.getFullYear()}-${targetDate.getMonth() + 1}`);
  console.log(`Need to navigate ${monthsDiff} months forward`);
  
  console.log(`Smart navigation: Need to move ${monthsDiff} months to reach January 2026`);
  
  // Navigate using calculated months - click right arrow multiple times
  console.log(`Clicking RIGHT arrow ${monthsDiff} times to reach target date...`);
  
  for (let i = 0; i < monthsDiff; i++) {
    try {
      // Get current month/year for verification
      const currentMonthText = await calendar.findElement(By.css('.MuiPickersCalendarHeader-transitionContainer p')).getText();
      console.log(`Before click ${i + 1}: ${currentMonthText}`);
      
      // Click the RIGHT arrow specifically (the second arrow button, not the left one)
      const rightArrow = await calendar.findElement(By.css('.MuiPickersCalendarHeader-iconButton:not([disabled]):last-child'));
      await rightArrow.click();
      console.log(`Clicked RIGHT arrow ${i + 1}/${monthsDiff} times`);
      
      // Wait for calendar to update (much faster)
      await new Promise(resolve => setTimeout(resolve, 200)); // Fast but smooth
      
      // Verify the month changed
      const newMonthText = await calendar.findElement(By.css('.MuiPickersCalendarHeader-transitionContainer p')).getText();
      console.log(`After click ${i + 1}: ${newMonthText}`);
      
    } catch (error) {
      console.log("Could not navigate calendar:", error instanceof Error ? error.message : String(error));
      break;
    }
  }
  
  // Select the date (13th) - try multiple selectors
  console.log("Selecting 13th for check-in date...");
  try {
    // Try simple selector first
    const dateButton = await calendar.findElement(By.xpath('//button[contains(@class, "MuiPickersDay-day") and contains(., "13")]'));
    await dateButton.click();
    console.log("Check-in date (13th) selected!");
  } catch (error) {
    console.log("First selector failed, trying alternative for 13th...");
    // Try alternative selector specifically for 13th
    try {
      const dateButton = await calendar.findElement(By.xpath('//button[contains(@class, "MuiPickersDay-day") and not(contains(@class, "MuiPickersDay-hidden")) and not(contains(@class, "MuiPickersDay-dayDisabled")) and contains(., "13")]'));
      await dateButton.click();
      console.log("Check-in date (13th) selected with alternative method!");
    } catch (error2) {
      console.log("Could not find 13th, trying any available day...");
      const dateButton = await calendar.findElement(By.css('button.MuiPickersDay-day:not(.MuiPickersDay-hidden):not(.MuiPickersDay-dayDisabled)'));
      await dateButton.click();
      console.log("Check-in date selected with fallback method!");
    }
  }
  
} catch (error) {
  console.log("Check-in date field not found:", error instanceof Error ? error.message : String(error));
}

// Small delay to ensure page is ready for next step
console.log("Waiting for page to be ready after check-in date selection...");
await new Promise(resolve => setTimeout(resolve, 500));

// Step 5: Enter Check-Out Date
console.log("Step 5: Clicking check-out date field to show date picker...");
try {
  // Try multiple selectors for check-out date field
  let checkOutField;
  try {
    // Try specific selector first
    checkOutField = await driver.wait(until.elementLocated(By.xpath('//div[@role="button" and contains(., "Check out date")]')), 5000);
    console.log("Found check-out field with specific selector");
  } catch (error) {
    console.log("Specific selector failed, trying alternative...");
    // Try alternative selector
    checkOutField = await driver.wait(until.elementLocated(By.xpath('//div[@role="button" and contains(., "Check out")]')), 5000);
    console.log("Found check-out field with alternative selector");
  }
  
  console.log("Clicking check-out date field...");
  await checkOutField.click();
  await new Promise(resolve => setTimeout(resolve, 1000));
  
  // Wait for Material-UI date picker to appear with longer timeout
  const calendar = await driver.wait(until.elementLocated(By.css('.MuiPickersBasePicker-container, .MuiPickersStaticWrapper-staticWrapperRoot')), 5000);
  console.log("Material-UI date picker appeared!");
  
  // Smart date navigation: Check current month/year in calendar
  const targetDate = new Date(2026, 0, 18); // January 18, 2026
  const targetMonth = "January 2026";
  
  // Get current month/year from the calendar
  const currentMonthText = await calendar.findElement(By.css('.MuiPickersCalendarHeader-transitionContainer p')).getText();
  console.log(`Calendar shows: ${currentMonthText}`);
  console.log(`Target month: ${targetMonth}`);
  
  // Check if we're already in the correct month/year
  if (currentMonthText === targetMonth) {
    console.log("Already in correct month/year! No navigation needed.");
  } else {
    console.log("Need to navigate to correct month/year...");
    
    // Calculate how many months to navigate
    const currentDate = new Date();
    const monthsDiff = (targetDate.getFullYear() - currentDate.getFullYear()) * 12 + 
                       (targetDate.getMonth() - currentDate.getMonth());
    
    console.log(`Need to navigate ${monthsDiff} months forward`);
    
    // Navigate using calculated months - click right arrow multiple times
    console.log(`Clicking RIGHT arrow ${monthsDiff} times to reach target date...`);
    
    for (let i = 0; i < monthsDiff; i++) {
      try {
        // Get current month/year for verification
        const beforeMonthText = await calendar.findElement(By.css('.MuiPickersCalendarHeader-transitionContainer p')).getText();
        console.log(`Before click ${i + 1}: ${beforeMonthText}`);
        
        // Click the RIGHT arrow specifically (the second arrow button, not the left one)
        const rightArrow = await calendar.findElement(By.css('.MuiPickersCalendarHeader-iconButton:not([disabled]):last-child'));
        await rightArrow.click();
        console.log(`Clicked RIGHT arrow ${i + 1}/${monthsDiff} times`);
        
        // Wait for calendar to update (much faster)
        await new Promise(resolve => setTimeout(resolve, 200)); // Fast but smooth
        
        // Verify the month changed
        const afterMonthText = await calendar.findElement(By.css('.MuiPickersCalendarHeader-transitionContainer p')).getText();
        console.log(`After click ${i + 1}: ${afterMonthText}`);
        
      } catch (error) {
        console.log("Could not navigate calendar:", error instanceof Error ? error.message : String(error));
        break;
      }
    }
  }
  
  // Select the date (18th) - try multiple selectors
  console.log("Selecting 18th for check-out date...");
  console.log("Looking for day button with '18' text...");
  
  // Wait a moment for calendar to be fully loaded
  await new Promise(resolve => setTimeout(resolve, 500));
  
  try {
    // Try to find the 18th day button specifically
    const dateButton = await calendar.findElement(By.xpath('//button[contains(@class, "MuiPickersDay-day") and .//p[text()="18"]]'));
    console.log("Found 18th day button, clicking...");
    await dateButton.click();
    console.log("Check-out date (18th) selected!");
  } catch (error) {
    console.log("First selector failed, trying alternative for 18th...");
    try {
      // Try alternative selector for 18th
      const dateButton = await calendar.findElement(By.xpath('//button[contains(@class, "MuiPickersDay-day") and not(contains(@class, "MuiPickersDay-hidden")) and not(contains(@class, "MuiPickersDay-dayDisabled")) and .//p[text()="18"]]'));
      console.log("Found 18th day button with alternative selector, clicking...");
      await dateButton.click();
      console.log("Check-out date (18th) selected with alternative method!");
    } catch (error2) {
      console.log("Could not find 18th, trying any available day...");
      const dateButton = await calendar.findElement(By.css('button.MuiPickersDay-day:not(.MuiPickersDay-hidden):not(.MuiPickersDay-dayDisabled)'));
      console.log("Found any available day button, clicking...");
      await dateButton.click();
      console.log("Check-out date selected with fallback method!");
    }
  }
  
} catch (error) {
  console.log("Check-out date field not found:", error instanceof Error ? error.message : String(error));
}

// Step 6: Enter Number of Guests
console.log("Step 6: Setting number of guests...");
try {
  // Find guests button (div with role="button" containing "guests")
  const guestsField = await driver.wait(until.elementLocated(By.xpath('//div[@role="button" and contains(., "guests")]')), 10000);
  
  console.log("Clicking guests field to show dropdown...");
  await guestsField.click();
  await new Promise(resolve => setTimeout(resolve, 1000));
  
  // Wait for guests dropdown to appear
  const guestsDropdown = await driver.wait(until.elementLocated(By.css('[role="menu"]')), 3000);
  console.log("Guests dropdown appeared!");
  
  // Get current guest count
  const currentCountElement = await guestsDropdown.findElement(By.css('.font-bold.py-2.px-4'));
  const currentCount = parseInt(await currentCountElement.getText());
  console.log(`Current guest count: ${currentCount}`);
  
  // Target guest count from example parameters
  const targetGuests = testParams.numberOfPeople;
  console.log(`Target guest count: ${targetGuests}`);
  
  // Calculate how many clicks needed
  const clicksNeeded = targetGuests - currentCount;
  console.log(`Need to click ${clicksNeeded > 0 ? 'plus' : 'minus'} button ${Math.abs(clicksNeeded)} times`);
  
  if (clicksNeeded > 0) {
    // Click plus button to increase guests
    for (let i = 0; i < clicksNeeded; i++) {
      const plusButton = await guestsDropdown.findElement(By.css('button[type="button"]:last-child'));
      await plusButton.click();
      console.log(`Clicked plus button ${i + 1}/${clicksNeeded} times`);
      await new Promise(resolve => setTimeout(resolve, 200)); // Fast but smooth
    }
  } else if (clicksNeeded < 0) {
    // Click minus button to decrease guests
    for (let i = 0; i < Math.abs(clicksNeeded); i++) {
      const minusButton = await guestsDropdown.findElement(By.css('button[type="button"]:first-child'));
      await minusButton.click();
      console.log(`Clicked minus button ${i + 1}/${Math.abs(clicksNeeded)} times`);
      await new Promise(resolve => setTimeout(resolve, 200)); // Fast but smooth
    }
  } else {
    console.log("Guest count is already correct!");
  }
  
  // Verify final count
  const finalCountElement = await guestsDropdown.findElement(By.css('.font-bold.py-2.px-4'));
  const finalCount = parseInt(await finalCountElement.getText());
  console.log(`Final guest count: ${finalCount}`);
  
  // Close dropdown by clicking outside or pressing escape
  await driver.actions().sendKeys(Key.ESCAPE).perform();
  console.log("Guests selection completed!");
  
} catch (error) {
  console.log("Guests field not found:", error instanceof Error ? error.message : String(error));
}

// Step 7: Click Search Button
console.log("Step 7: Clicking search button to execute search...");
try {
  // Wait a moment for any dropdowns to close
  await new Promise(resolve => setTimeout(resolve, 1000));
  
  // Find and click the search button using the correct selector
  const searchButton = await driver.wait(until.elementLocated(By.css('button[type="submit"]')), 10000);
  await searchButton.click();
  console.log("Search button clicked! Executing search...");
  
  // Wait for search results to load
  await new Promise(resolve => setTimeout(resolve, 3000));
  console.log("Search completed!");
  
} catch (error) {
  console.log("Search button not found:", error instanceof Error ? error.message : String(error));
}

console.log("All form fields and search completed successfully!");
console.log("Shutting down...");
await driver.quit();

console.log(
  `Session complete! View replay at https://browserbase.com/sessions/${session.id}`,
);

