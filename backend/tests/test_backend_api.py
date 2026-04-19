import pytest
import requests
import base64
import os
from io import BytesIO
from PIL import Image

# Test module for Food Analyzer API
# Tests all CRUD operations and AI analysis endpoint

class TestHealthCheck:
    """Basic health check endpoint"""
    
    def test_root_endpoint(self, api_client, base_url):
        """Test GET /api/ returns success"""
        response = api_client.get(f"{base_url}/api/")
        assert response.status_code == 200
        data = response.json()
        assert "message" in data


class TestAnalyzeEndpoint:
    """Test POST /api/analyze - AI food analysis"""
    
    @pytest.fixture
    def sample_food_image_base64(self):
        """Generate a simple test image with visual features (gradient)"""
        # Create a 100x100 image with gradient (has visual features)
        img = Image.new('RGB', (100, 100))
        pixels = img.load()
        for i in range(100):
            for j in range(100):
                # Create gradient pattern
                pixels[i, j] = (i * 2, j * 2, (i + j) % 256)
        
        buffer = BytesIO()
        img.save(buffer, format='JPEG')
        img_bytes = buffer.getvalue()
        return base64.b64encode(img_bytes).decode('utf-8')
    
    def test_analyze_food_success(self, api_client, base_url, sample_food_image_base64):
        """Test successful food analysis with valid image"""
        payload = {
            "image_base64": sample_food_image_base64,
            "mime_type": "image/jpeg"
        }
        response = api_client.post(f"{base_url}/api/analyze", json=payload)
        
        # AI might return "No food detected" for test image, but should succeed
        assert response.status_code == 200
        
        data = response.json()
        # Verify response structure
        assert "id" in data
        assert "food_name" in data
        assert "nutrition" in data
        assert "ingredients" in data
        assert "allergens" in data
        assert "health_score" in data
        assert "created_at" in data
        
        # Verify nutrition structure
        nutrition = data["nutrition"]
        assert "calories" in nutrition
        assert "protein" in nutrition
        assert "carbs" in nutrition
        assert "fats" in nutrition
        assert "fiber" in nutrition
        assert "sugar" in nutrition
        
        # Store scan_id for later tests
        pytest.test_scan_id = data["id"]
    
    def test_analyze_invalid_base64(self, api_client, base_url):
        """Test analyze with invalid base64 returns 400"""
        payload = {
            "image_base64": "not-valid-base64!!!",
            "mime_type": "image/jpeg"
        }
        response = api_client.post(f"{base_url}/api/analyze", json=payload)
        assert response.status_code == 400


class TestScansEndpoints:
    """Test scan CRUD operations"""
    
    def test_list_scans(self, api_client, base_url):
        """Test GET /api/scans returns list"""
        response = api_client.get(f"{base_url}/api/scans")
        assert response.status_code == 200
        
        data = response.json()
        assert isinstance(data, list)
        
        # If scans exist, verify structure
        if len(data) > 0:
            scan = data[0]
            assert "id" in scan
            assert "food_name" in scan
            assert "nutrition" in scan
            # image_base64 should be excluded from list endpoint
            assert "image_base64" not in scan
    
    def test_search_scans(self, api_client, base_url):
        """Test GET /api/scans?q=search"""
        # First create a scan with known name
        response = api_client.get(f"{base_url}/api/scans")
        assert response.status_code == 200
        
        scans = response.json()
        if len(scans) > 0:
            # Search for first scan's food name
            search_term = scans[0]["food_name"][:3]  # First 3 chars
            search_response = api_client.get(f"{base_url}/api/scans?q={search_term}")
            assert search_response.status_code == 200
            
            results = search_response.json()
            assert isinstance(results, list)
    
    def test_get_scan_by_id(self, api_client, base_url):
        """Test GET /api/scans/{id} returns full scan with image"""
        # Get list of scans first
        list_response = api_client.get(f"{base_url}/api/scans")
        assert list_response.status_code == 200
        
        scans = list_response.json()
        if len(scans) == 0:
            pytest.skip("No scans available to test")
        
        scan_id = scans[0]["id"]
        
        # Get single scan
        response = api_client.get(f"{base_url}/api/scans/{scan_id}")
        assert response.status_code == 200
        
        data = response.json()
        assert data["id"] == scan_id
        assert "food_name" in data
        assert "nutrition" in data
        assert "image_base64" in data  # Should include image for detail view
        assert "_id" not in data  # MongoDB _id should be excluded
    
    def test_get_scan_not_found(self, api_client, base_url):
        """Test GET /api/scans/{id} with invalid id returns 404"""
        response = api_client.get(f"{base_url}/api/scans/invalid-id-12345")
        assert response.status_code == 404


class TestMealAssignment:
    """Test PATCH /api/scans/{id}/meal endpoint"""
    
    def test_update_meal_type(self, api_client, base_url):
        """Test assigning meal type to scan"""
        # Get a scan first
        list_response = api_client.get(f"{base_url}/api/scans")
        assert list_response.status_code == 200
        
        scans = list_response.json()
        if len(scans) == 0:
            pytest.skip("No scans available to test")
        
        scan_id = scans[0]["id"]
        
        # Update meal type
        payload = {"meal_type": "breakfast"}
        response = api_client.patch(f"{base_url}/api/scans/{scan_id}/meal", json=payload)
        assert response.status_code == 200
        
        data = response.json()
        assert data["ok"] is True
        assert data["meal_type"] == "breakfast"
        
        # Verify persistence by fetching scan again
        get_response = api_client.get(f"{base_url}/api/scans/{scan_id}")
        assert get_response.status_code == 200
        updated_scan = get_response.json()
        assert updated_scan["meal_type"] == "breakfast"
    
    def test_update_meal_invalid_type(self, api_client, base_url):
        """Test invalid meal type returns 400"""
        list_response = api_client.get(f"{base_url}/api/scans")
        scans = list_response.json()
        
        if len(scans) == 0:
            pytest.skip("No scans available to test")
        
        scan_id = scans[0]["id"]
        
        payload = {"meal_type": "invalid_meal"}
        response = api_client.patch(f"{base_url}/api/scans/{scan_id}/meal", json=payload)
        assert response.status_code == 400
    
    def test_update_meal_not_found(self, api_client, base_url):
        """Test updating non-existent scan returns 404"""
        payload = {"meal_type": "lunch"}
        response = api_client.patch(f"{base_url}/api/scans/invalid-id/meal", json=payload)
        assert response.status_code == 404


class TestTodaySummary:
    """Test GET /api/today endpoint"""
    
    def test_today_summary(self, api_client, base_url):
        """Test daily summary returns correct structure"""
        response = api_client.get(f"{base_url}/api/today")
        assert response.status_code == 200
        
        data = response.json()
        assert "date" in data
        assert "meals" in data
        assert "totals" in data
        assert "goals" in data
        
        # Verify meals structure
        meals = data["meals"]
        assert "breakfast" in meals
        assert "lunch" in meals
        assert "dinner" in meals
        assert "snack" in meals
        assert "unassigned" in meals
        
        # Verify totals structure
        totals = data["totals"]
        assert "calories" in totals
        assert "protein" in totals
        assert "carbs" in totals
        assert "fats" in totals
        assert "fiber" in totals
        assert "sugar" in totals
        
        # Verify goals structure
        goals = data["goals"]
        assert goals["calories"] == 2000
        assert goals["protein"] == 120


class TestDeleteScan:
    """Test DELETE /api/scans/{id} endpoint"""
    
    def test_delete_scan(self, api_client, base_url, sample_food_image_base64=None):
        """Test deleting a scan"""
        # Create a test scan first
        if sample_food_image_base64 is None:
            # Generate simple test image
            img = Image.new('RGB', (50, 50), color='red')
            buffer = BytesIO()
            img.save(buffer, format='JPEG')
            sample_food_image_base64 = base64.b64encode(buffer.getvalue()).decode('utf-8')
        
        create_payload = {
            "image_base64": sample_food_image_base64,
            "mime_type": "image/jpeg"
        }
        create_response = api_client.post(f"{base_url}/api/analyze", json=create_payload)
        
        if create_response.status_code != 200:
            pytest.skip("Could not create test scan for deletion")
        
        scan_id = create_response.json()["id"]
        
        # Delete the scan
        delete_response = api_client.delete(f"{base_url}/api/scans/{scan_id}")
        assert delete_response.status_code == 200
        
        data = delete_response.json()
        assert data["ok"] is True
        
        # Verify deletion by trying to fetch
        get_response = api_client.get(f"{base_url}/api/scans/{scan_id}")
        assert get_response.status_code == 404
    
    def test_delete_scan_not_found(self, api_client, base_url):
        """Test deleting non-existent scan returns 404"""
        response = api_client.delete(f"{base_url}/api/scans/invalid-id-99999")
        assert response.status_code == 404
